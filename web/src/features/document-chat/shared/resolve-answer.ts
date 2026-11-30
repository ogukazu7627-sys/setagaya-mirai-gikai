import {
  GENERATION_FAILED_LINE,
  NO_JUDGEMENT_SENTENCE,
  NO_OPINION_LINE,
  NOT_FOUND_LINE,
  NOTHING_RELATED_LINE,
  outOfScopeLine,
  WITHHELD_LINE,
} from "./fixed-lines";
import {
  findUngroundedDates,
  findUngroundedKanjiNumbers,
  findUngroundedNumbers,
} from "./numbers";
import type { MeaningVerdict, ModelAnswer } from "./schemas";
import { SPEAKERS, speakerOf } from "./speaker";
import { termOverlap } from "./term-overlap";
import { eraVariants, findQuoteSpan, flatten, normalizeForMatch } from "./text";
import type {
  AnswerSource,
  ChatAnswer,
  Passage,
  SourceDocument,
} from "./types";

/**
 * AIの返事を、画面に出してよい答えに組み立てる。
 *
 * AIの文をそのまま信じない。次のことを確かめ、ひとつでも外れたら答えを出さず、
 * 資料の文そのもの（AIが根拠に選んだ箇所と、質問に近い箇所）を見せる。
 *
 * まず、機械で確かめる。
 * 1. 引用が、AIに渡した箇所に、そのままの文字である（否定の手前で切った引用は認めない）
 * 2. 答えの中の数字・日付が、引用した箇所にある（質問に書かれた数字は根拠にしない）
 * 3. 「資料には書かれていない」と言い切っていない（AIが読んだのは資料の一部だけなので）
 * 4. 参加者や所有者の言葉だけを根拠に、「区は〜」と書いていない
 * 5. 長すぎない、リンクを書いていない
 *
 * ここまでを通った答えだけを、意味の検査（meaning-check.ts。2回めのAI呼び出し）にかける。
 * 6. 答えの1文1文が言っていることが、引用した箇所に書かれている（言いかえで意味が変わっていない）
 *
 * 意味の検査をかけられなかったとき（AIを呼べない・利用上限）は、かわりに言葉の重なりを機械で見る。
 * 7. 答えの言葉が、引用した箇所の言葉と重なっている（1文ごと5割、ぜんたい6割）
 *
 * 意味の検査もAIなので、間違うことがある。言葉の重なりは、正しい言いかえと作り話を分けられない。
 * だから画面では、答えの下に、根拠の文を資料のまま（文の切れ目まで）必ず見せる。
 */

export const ANSWER_LIMITS = {
  text: 700,
  sources: 4,
  /** 引用として認める最短の長さ（かっこや句読点を除いた字数）。「25m」だけのような引用は根拠にしない。 */
  quoteMin: 8,
  quoteMax: 200,
  /** 画面に出す引用の長さ。文の切れ目まで広げた結果がこれより長ければ、AIが示した所だけを出す。 */
  quoteShown: 240,
  related: 3,
  relatedExcerpt: 140,
  /**
   * 1文ごとの、言葉の重なりの下限。これより低い文があれば、答えを出さない。
   * 意味の検査をかけられなかったときと、意味の検査が「資料の中身を言っていない」とした文に使う。
   */
  sentenceOverlap: 0.5,
  /** 答えぜんたいの、言葉の重なりの下限。意味の検査をかけられなかったときだけ使う。 */
  answerOverlap: 0.6,
  /** 言葉の重なりを見るのは、数えられる組がこの数以上ある文だけ（短い文は割合がぶれるため）。 */
  overlapMinPairs: 6,
} as const;

/**
 * 「資料に／資料には／資料の中に／資料では／どの資料にも」のような、資料ぜんたいについての言い方。
 * 「資料によると」「資料により」は、書かれていることを伝える言い方なので除く（うしろの「よ」を見ている）。
 */
const WHOLE_CORPUS =
  /資料(?:全体|の中|のどこ|上)?(?:に|には|にも|では|でも|の中に|からは)(?!よ)/;
/** 「書かれていない」「記載がない」のように、書いてあるかどうかについて「無い」と言う言い方。 */
const ABSENCE =
  /書かれて(?:いない|いません|おらず|おりません)|書いて(?:ない|ありません|いない|いません)|(?:記載|記述|明記|言及|掲載)(?:は|が|も)?(?:されて)?(?:いない|いません|おらず|ありません|ございません|なく|ない)|(?:情報|数字|金額|説明|データ|定め|決まり)(?:は|が|も)(?:ありません|ございません|なく|ない)|載って(?:いない|いません)|触れられて(?:いない|いません)|示されて(?:いない|いません)|示せません|見当たりません|見当たらない|含まれて(?:いない|いません)|分かりません/;
/** 読んだ範囲をことわる言い方。これがあれば、資料ぜんたいについての言い切りにはあたらない。 */
const SCOPED =
  /今回(?:探した|確かめた|読んだ|見た)|(?:渡された|探した|確かめた|読んだ)(?:箇所|範囲|資料)/;

/** 「資料には〜は書かれていません」のように、資料ぜんたいに無いと言い切っている文か。 */
function claimsAbsence(sentence: string) {
  return (
    WHOLE_CORPUS.test(sentence) &&
    ABSENCE.test(sentence) &&
    !SCOPED.test(sentence)
  );
}

/** 「今回探した箇所には、〜は見当たりませんでした」のように、読んだ範囲をことわって「無い」と言う文か。 */
function isScopedAbsence(sentence: string) {
  return SCOPED.test(sentence) && ABSENCE.test(sentence);
}

/** 答えを、1文ずつに分ける。 */
export function splitSentences(text: string) {
  return text
    .split(/(?<=[。！？!?])|\n/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * 「資料には〜は書かれていません」のように、資料ぜんたいに無いと言い切っている文があるか。
 * AIが読んでいるのは、質問に近い一部の箇所だけ。ほかの箇所に書いてあるかもしれないので、
 * 言い切りは認めない（「今回探した箇所には見当たりませんでした」のような言い方は認める）。
 */
export function claimsAbsenceFromAllDocuments(text: string) {
  return splitSentences(text).some(claimsAbsence);
}

export type ResolveContext = {
  subject: string;
  question: string;
  /** AIに渡した箇所。引用は、この中からしか認めない。 */
  provided: readonly Passage[];
  /** 質問に近かった順の箇所。答えを出せなかったときに見せる。 */
  nearest: readonly Passage[];
  documents: readonly SourceDocument[];
};

/**
 * 〔 〕で囲んだ所は、資料を文字に起こすときに付けた注記（「〔図の中の文字〕」など）で、資料の文ではない。
 * 画面に「資料の文のまま」として見せる文からは、取りのぞく。
 */
function withoutNotes(text: string) {
  return text.replace(/〔[^〕]*〕/g, "");
}

/** 箇所の頭から、文の切れ目までを抜き出す。 */
export function excerptOf(text: string, limit: number) {
  const flat = flatten(withoutNotes(text));
  if (flat.length <= limit) return flat;
  const head = flat.slice(0, limit);
  const stop = head.lastIndexOf("。");
  return stop >= limit * 0.5 ? head.slice(0, stop + 1) : `${head}…`;
}

function relatedSources(passages: readonly Passage[]): AnswerSource[] {
  return (
    passages
      .map((passage) => ({
        passageId: passage.id,
        docId: passage.docId,
        page: passage.page,
        quote: excerptOf(passage.text, ANSWER_LIMITS.relatedExcerpt),
        context: passage.context,
        fromImage: passage.fromImage,
      }))
      // 注記だけの箇所は、見せる文が残らないので出さない。
      .filter((source) => source.quote.length > 0)
      .slice(0, ANSWER_LIMITS.related)
  );
}

/** 引用のすぐ後ろにあると、引用の意味が変わってしまう言葉（否定や、できないこと）。 */
const NEGATION = /ない|なく|なかっ|ません|ずに|ず[、。]|不可|困難|難し|反対/;

/**
 * 引用を、資料の文の切れ目まで広げる。
 * AIが文の途中で切った引用（「〜する案は採用」）を、資料の文のとおり
 * （「〜する案は採用しないこととしました。」）に戻して見せるため。
 * 切った所のすぐ後ろに否定の言葉があれば、意味が逆になるおそれがあるので、その引用は認めない。
 */
export function quoteInFullSentence(
  passageText: string,
  span: { start: number; end: number }
): string | null {
  const before = passageText.slice(0, span.start);
  const start =
    Math.max(before.lastIndexOf("。"), before.lastIndexOf("\n")) + 1;
  const stops = ["。", "\n"]
    .map((mark) => passageText.indexOf(mark, span.end))
    .filter((index) => index >= 0);
  const stop = stops.length > 0 ? Math.min(...stops) : passageText.length;
  const end = passageText[stop] === "。" ? stop + 1 : stop;
  // 引用が句点で終わっていれば、その文は言い切られている。
  const tail =
    passageText[span.end - 1] === "。" ? "" : passageText.slice(span.end, end);
  if (NEGATION.test(tail)) return null;
  // 引用そのものに注記が入っていないことは、呼ぶ側で確かめてある。ここで除くのは、広げた先にある注記。
  const whole = flatten(
    withoutNotes(passageText.slice(start, Math.max(end, span.end)))
  );
  if (whole.length <= ANSWER_LIMITS.quoteShown) return whole;
  const shown = flatten(passageText.slice(span.start, span.end));
  return tail.trim() ? `${shown}…` : shown;
}

/** 引用を認めなかった理由。 */
export type CitationRejection =
  | "unknown_id"
  | "too_short"
  | "too_long"
  | "not_in_passage"
  | "editorial_note"
  | "cut_before_negation";

/**
 * 引用が書かれている箇所を探す。
 * AIが示した id の箇所に無ければ（id の書きまちがいもふくむ）、渡したほかの箇所から探す。
 * どの箇所であっても、渡した資料の文にそのままの文字であることは変わらないので、根拠にしてよい。
 * 画面には、実際に見つかった箇所の資料名とページを出す。
 */
function locateQuote(
  quote: string,
  named: Passage | undefined,
  provided: readonly Passage[]
) {
  for (const passage of named ? [named, ...provided] : provided) {
    const span = findQuoteSpan(passage.text, quote);
    if (span) return { passage, span };
  }
  return null;
}

/**
 * AIが示した引用を、渡した箇所の文と照らす。
 * そのままの文字であるものだけを残し、認めなかったものは理由を返す。
 */
export function inspectCitations(
  citations: ModelAnswer["citations"],
  provided: readonly Passage[]
): { verified: AnswerSource[]; rejected: CitationRejection[] } {
  const byId = new Map(provided.map((passage) => [passage.id, passage]));
  const seen = new Set<string>();
  const verified: AnswerSource[] = [];
  const rejected: CitationRejection[] = [];
  for (const citation of citations) {
    if (verified.length >= ANSWER_LIMITS.sources) break;
    const length = normalizeForMatch(citation.quote).length;
    if (length < ANSWER_LIMITS.quoteMin) {
      rejected.push("too_short");
      continue;
    }
    if (length > ANSWER_LIMITS.quoteMax) {
      rejected.push("too_long");
      continue;
    }
    const named = byId.get(citation.passageId.trim());
    const located = locateQuote(citation.quote, named, provided);
    if (!located) {
      rejected.push(named ? "not_in_passage" : "unknown_id");
      continue;
    }
    const { passage, span } = located;
    // 〔 〕は、文字に起こすときに付けた注記。資料の文ではないので、引用にしない。
    if (/[〔〕]/.test(passage.text.slice(span.start, span.end))) {
      rejected.push("editorial_note");
      continue;
    }
    const quote = quoteInFullSentence(passage.text, span);
    if (!quote) {
      rejected.push("cut_before_negation");
      continue;
    }
    const key = `${passage.id}\n${quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    verified.push({
      passageId: passage.id,
      docId: passage.docId,
      page: passage.page,
      quote,
      context: passage.context,
      fromImage: passage.fromImage,
    });
  }
  return { verified, rejected };
}

/** AIが示した引用のうち、渡した箇所にそのままの文字であるものだけを残す。 */
export function verifyCitations(
  citations: ModelAnswer["citations"],
  provided: readonly Passage[]
): AnswerSource[] {
  return inspectCitations(citations, provided).verified;
}

type Cited = { passage: Passage; doc?: SourceDocument };

/** 引用した箇所（同じ箇所を2回引用していても1つ）。 */
export function citedPassages(
  sources: readonly AnswerSource[],
  provided: readonly Passage[]
): Passage[] {
  const cited = new Set(sources.map((source) => source.passageId));
  return provided.filter((passage) => cited.has(passage.id));
}

function withDocuments(
  passages: readonly Passage[],
  documents: readonly SourceDocument[]
): Cited[] {
  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  return passages.map((passage) => ({ passage, doc: byId.get(passage.docId) }));
}

/** 答えの数字と言葉を照らす先。引用した箇所の文と見出し、その資料の名前と時期。 */
function groundingTexts(cited: readonly Cited[]) {
  const texts = cited.flatMap(({ passage, doc }) => [
    passage.context,
    passage.text,
    doc?.title ?? "",
    doc?.period ?? "",
  ]);
  return [...texts, eraVariants(texts.join("\n"))];
}

/** 「区は〜」「世田谷区が〜」のように、区を主語にした言い方。 */
const WARD_SUBJECT = /(?:世田谷区|区)(?:は|が|も|としては|では)/;
/** その文が、区以外のだれかの言葉を伝えていることを示す言葉。 */
const OTHER_VOICE = /意見|質問|指摘|要望|声|参加者|住民|所有者|住友不動産/;

/**
 * 参加者や所有者の言葉だけを根拠にしているのに、「区は〜」と区の説明のように書いているか。
 * 根拠の中に、区の説明の箇所か、だれの言葉か決まっていない箇所（区の配布資料など）があれば、あたらない。
 */
function attributesOthersToWard(
  sentences: readonly string[],
  cited: readonly Cited[]
) {
  const speakers = cited.map(({ passage, doc }) => speakerOf(passage, doc));
  const onlyOthers = speakers.every(
    (speaker) => speaker !== "" && speaker !== SPEAKERS.ward
  );
  return (
    onlyOthers &&
    sentences.some(
      (sentence) => WARD_SUBJECT.test(sentence) && !OTHER_VOICE.test(sentence)
    )
  );
}

const LINK = /https?:\/\/|www\.|[a-z0-9-]+\.(?:com|jp|org|net|info|io|co)\b/i;

/** 答えを出さなかった理由（外れた検査の名前）。ログ・API の返事・試しの道具で使う。画面には出さない。 */
export type AnswerProblemCode =
  | "empty"
  | "too_long"
  | "link"
  | "no_citation"
  | "absence_claim"
  | "ward_attribution"
  | "number"
  | "date"
  | "sentence_overlap"
  | "answer_overlap"
  | "meaning";

export type AnswerProblem = {
  code: AnswerProblemCode;
  /** 外れ方の大きさ（「4/10」「2件」など）。答えの中身はふくまない。 */
  measure: string;
  /** 外れた文。答えの中身なので、AIへの書き直しの指示と、試しの道具でだけ使う（返事やログには出さない）。 */
  sentence?: string;
  /**
   * 外れた中身。number・date では、引用した箇所に無かった数字・日付。
   * meaning では、意味の検査で「書かれていない」とされた文。これも答えの中身。
   */
  values?: string[];
};

const NO_JUDGEMENT = normalizeForMatch(NO_JUDGEMENT_SENTENCE);

/**
 * 評価を求められた部分をことわる、決まった1文か。
 * 資料の言葉ではないが、事実を何も言っていないので、資料と照らさない。
 * 一字でも違えば認めない（「〜したことの判断は、お答えできません」のように、
 * ことわる文に見せかけて資料に無い話を入れられないようにするため）。
 */
function isNoJudgementSentence(sentence: string) {
  return normalizeForMatch(sentence) === NO_JUDGEMENT;
}

/**
 * 資料と照らす文。答えを1文ずつに分け、評価をことわる決まった1文を除いたもの。
 * 意味の検査には、この並びのまま番号を付けて渡す。
 */
export function claimSentences(text: string) {
  return splitSentences(text).filter(
    (sentence) => !isNoJudgementSentence(sentence)
  );
}

/**
 * 答えの文が、引用した箇所に裏づけられているかを、何で確かめるか。
 * - numbers: 数字と日付だけ。意味の検査にかける前に使う。
 * - overlap: 数字と日付に加えて、言葉の重なり（1文ごと5割・ぜんたい6割）。
 *   意味の検査をかけられなかったときに使う。
 * - meaning: 数字と日付に加えて、意味の検査の判定（claimSentences の並び）。
 */
export type Grounding =
  | { by: "numbers" }
  | { by: "overlap" }
  | { by: "meaning"; verdicts: readonly MeaningVerdict[] };

/**
 * その文の、言葉の重なりの下限。見ないときは null。
 *
 * 意味の検査が「書かれている」とした文は、意味を確かめてあるので、言葉の重なりは見ない。
 * やさしい言いかえは重なりが小さく（「条件を満たせば」は「要件に適合する場合」とほとんど重ならない）、
 * 作り話と割合で分けられないので、低い下限も残さない。
 * 「今回探した箇所には、〜は見当たりませんでした」の文も、検査役が「〜」を引用した箇所と照らしているので、同じに扱う。
 *
 * それ以外の「資料の中身を言っていない」とされた文は、意味を確かめていない。本当に決まった言い回しだけの文かを、
 * 言葉の重なりで見る（作り話を「中身を言っていない文」として通されないようにするため）。
 */
function overlapFloor(
  grounding: Grounding,
  sentence: string,
  verdict?: MeaningVerdict
) {
  if (grounding.by === "overlap") return ANSWER_LIMITS.sentenceOverlap;
  if (verdict === "no_claim" && !isScopedAbsence(sentence))
    return ANSWER_LIMITS.sentenceOverlap;
  return null;
}

/** 答えの文のうち、引用した箇所で裏づけられない所（数字・日付・意味・言葉の重なり）。 */
function groundingProblems(
  sentences: readonly string[],
  cited: readonly Cited[],
  question: string,
  grounding: Grounding
): AnswerProblem[] {
  const base = groundingTexts(cited);
  const problems: AnswerProblem[] = [];
  const unsupported: string[] = [];
  let total = 0;
  let covered = 0;
  for (const [index, sentence] of sentences.entries()) {
    // 「〜は、今回探した箇所には見当たりませんでした」と言うときだけ、質問の言葉と数字を使ってよい。
    // それ以外の文で質問の数字を認めると、利用者が書いた数字を、資料の数字のように言い直せてしまう。
    const ground = isScopedAbsence(sentence) ? [...base, question] : base;
    const numbers = [
      ...findUngroundedNumbers(sentence, ground),
      ...findUngroundedKanjiNumbers(sentence, ground),
    ];
    if (numbers.length > 0)
      problems.push({
        code: "number",
        measure: `${numbers.length}件`,
        sentence,
        values: numbers,
      });
    const dates = findUngroundedDates(sentence, ground);
    if (dates.length > 0)
      problems.push({
        code: "date",
        measure: `${dates.length}件`,
        sentence,
        values: dates,
      });
    // 判定の無い文は、確かめられていないので「書かれていない」と同じに扱う。
    const verdict =
      grounding.by === "meaning"
        ? (grounding.verdicts[index] ?? "unsupported")
        : undefined;
    if (verdict === "unsupported") unsupported.push(sentence);
    const floor = overlapFloor(grounding, sentence, verdict);
    if (floor === null) continue;
    const overlap = termOverlap(sentence, ground);
    if (
      overlap.total >= ANSWER_LIMITS.overlapMinPairs &&
      overlap.covered / overlap.total < floor
    )
      problems.push({
        code: "sentence_overlap",
        measure: `${overlap.covered}/${overlap.total}`,
        sentence,
      });
    total += overlap.total;
    covered += overlap.covered;
  }
  if (
    grounding.by === "overlap" &&
    total > 0 &&
    covered / total < ANSWER_LIMITS.answerOverlap
  )
    problems.push({ code: "answer_overlap", measure: `${covered}/${total}` });
  if (unsupported.length > 0)
    problems.push({
      code: "meaning",
      measure: `${unsupported.length}/${sentences.length}`,
      values: unsupported,
    });
  return problems;
}

/**
 * 答えを出さないときに見せる箇所。
 * AIが根拠に選んだ資料の文（そのままの文字だと確かめたもの）があれば、それを先にする。
 * 質問への答えが書かれている所を、言葉の近さだけで選ぶより、当てやすいため。見せるのは資料の文だけ。
 */
function withheld(
  context: ResolveContext,
  line = WITHHELD_LINE,
  cited: readonly AnswerSource[] = []
): ChatAnswer {
  const citedIds = new Set(cited.map((source) => source.passageId));
  const near = relatedSources(
    context.nearest.filter((passage) => !citedIds.has(passage.id))
  );
  const related = [...cited, ...near].slice(
    0,
    Math.max(ANSWER_LIMITS.related, cited.length)
  );
  return {
    status: "withheld",
    text: related.length > 0 ? line : NOTHING_RELATED_LINE,
    sources: [],
    related,
  };
}

/** AIを呼べなかった、返事の形が合わなかった、などのときの答え。 */
export function resolveGenerationFailure(context: ResolveContext): ChatAnswer {
  return withheld(context, GENERATION_FAILED_LINE);
}

export type AnswerInspection = {
  /** そのままの文字だと確かめた引用。 */
  sources: AnswerSource[];
  /** 外れた検査。空なら、画面に出してよい。 */
  problems: AnswerProblem[];
  /** 認めなかった引用の理由。 */
  rejectedCitations: CitationRejection[];
};

/**
 * AIの答えを、引用した箇所と照らして確かめる。
 * grounding を省くと、意味の検査なし（言葉の重なりで見る）で確かめる。
 */
export function inspectAnswer(
  model: ModelAnswer,
  context: ResolveContext,
  grounding: Grounding = { by: "overlap" }
): AnswerInspection {
  const text = model.answer.trim();
  const { verified: sources, rejected: rejectedCitations } = inspectCitations(
    model.citations,
    context.provided
  );
  const cited = withDocuments(
    citedPassages(sources, context.provided),
    context.documents
  );
  const sentences = splitSentences(text);
  const problems: AnswerProblem[] = [];
  if (text.length === 0) problems.push({ code: "empty", measure: "" });
  if (text.length > ANSWER_LIMITS.text)
    problems.push({ code: "too_long", measure: `${text.length}字` });
  if (LINK.test(text)) problems.push({ code: "link", measure: "" });
  if (sources.length === 0)
    problems.push({
      code: "no_citation",
      measure: `0/${model.citations.length}`,
    });
  for (const sentence of sentences.filter(claimsAbsence))
    problems.push({ code: "absence_claim", measure: "", sentence });
  if (attributesOthersToWard(sentences, cited))
    problems.push({ code: "ward_attribution", measure: "" });
  problems.push(
    ...groundingProblems(
      claimSentences(text),
      cited,
      context.question,
      grounding
    )
  );
  return { sources, problems, rejectedCitations };
}

/**
 * どの検査で外れたかを、答えの中身をふくまない短い言葉にする（「sentence_overlap 4/10」など）。
 * 本番でどの検査が効きすぎているかを見るためのもの。
 */
export function describeInspection(inspection: AnswerInspection): string[] {
  return [
    ...inspection.problems.map((problem) =>
      [problem.code, problem.measure].filter(Boolean).join(" ")
    ),
    ...inspection.rejectedCitations.map((reason) => `citation ${reason}`),
  ];
}

export type ResolvedAnswer = {
  answer: ChatAnswer;
  /** 検査で止めたときの、外れた検査の一覧（中身はふくまない）。止めていなければ空。 */
  diagnostics: string[];
  /** 検査で止めたときの、検査の結果。AIに理由を伝えて書き直させるのに使う。 */
  inspection?: AnswerInspection;
};

/**
 * AIの返事を、画面に出してよい答えにする。検査で止めたときは、どの検査で外れたかも返す。
 * grounding を省くと、意味の検査なし（言葉の重なりで見る）で確かめる。
 */
export function resolveAnswerWithDiagnostics(
  model: ModelAnswer,
  context: ResolveContext,
  grounding?: Grounding
): ResolvedAnswer {
  const fixed = (answer: ChatAnswer): ResolvedAnswer => ({
    answer,
    diagnostics: [],
  });
  if (model.kind === "out_of_scope")
    return fixed({
      status: "out_of_scope",
      text: outOfScopeLine(context.subject),
      sources: [],
      related: [],
    });
  if (model.kind === "no_opinion")
    return fixed({
      status: "no_opinion",
      text: NO_OPINION_LINE,
      sources: [],
      related: [],
    });
  // 探し直しを2回たのまれたときも、見つからなかったものとして扱う。
  if (model.kind === "not_found" || model.kind === "search")
    return fixed({
      status: "not_found",
      text: NOT_FOUND_LINE,
      sources: [],
      related: relatedSources(context.nearest),
    });

  const inspection = inspectAnswer(model, context, grounding);
  if (inspection.problems.length > 0)
    return {
      answer: withheld(context, WITHHELD_LINE, inspection.sources),
      diagnostics: describeInspection(inspection),
      inspection,
    };
  return fixed({
    status: "answered",
    text: model.answer.trim(),
    sources: inspection.sources,
    related: [],
  });
}

export function resolveAnswer(
  model: ModelAnswer,
  context: ResolveContext
): ChatAnswer {
  return resolveAnswerWithDiagnostics(model, context).answer;
}
