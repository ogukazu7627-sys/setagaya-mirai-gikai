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
import {
  hasHeader,
  joinCells,
  leadingRowCells,
  quotedCells,
  withoutCellBreaks,
} from "./table-quote";
import { termOverlap } from "./term-overlap";
import {
  eraVariants,
  findQuoteSpan,
  flatten,
  normalizeForMatch,
  overlapsNote,
  type TextSpan,
  withoutNotes,
} from "./text";
import type {
  AnswerSource,
  ChatAnswer,
  Passage,
  QuotedCell,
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
 * 4. 質問を「はい」「いいえ」で受けていない（何を認めたのかが、質問を読まないと決まらないので）
 * 5. 参加者や所有者の言葉だけを根拠に、「区は〜」と書いていない
 * 6. 長すぎない、リンクを書いていない
 *
 * ここまでを通った答えだけを、意味の検査（meaning-check.ts。2回めのAI呼び出し）にかける。
 * 7. 答えの1文1文が言っていることが、引用した箇所に書かれている（言いかえで意味が変わっていない）
 *
 * 検査役を呼べなかったとき（失敗・時間切れ・利用上限）は、かわりに言葉の重なりを機械で見る。
 * 8. 答えの言葉が、引用した箇所の言葉と重なっている（1文ごと5割、ぜんたい6割）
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
   * 検査役を呼べなかったときと、検査役が「資料の中身を言っていない」とした文（そのまとめた割合にも）に使う。
   */
  sentenceOverlap: 0.5,
  /** 答えぜんたいの、言葉の重なりの下限。検査役を呼べなかったときだけ使う。 */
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

/** 「無い」と言う言い方で、文が終わっている。 */
const ENDS_WITH_ABSENCE = new RegExp(
  `(?:${ABSENCE.source})(?:でした)?[。．.！!]?$`
);
/** 文の途中で、別の話をつなぐ言い方（「〜しましたが、」「〜ものの」「〜けれど」）。 */
const JOINS_ANOTHER_CLAIM =
  /(?:ます|ました|です|でした|ません|ない|た|だ)が[、,]|ものの|けれど|一方[、,で]/;

/**
 * 「〜は、今回探した箇所には見当たりませんでした。」のように、読んだ範囲をことわって「無い」と言うだけの文か。
 * 文が「無い」という言い方で終わっていて、別の話をつないでいないものだけを認める
 * （「見当たりませんでしたが、〜は決まっています」「〜しましたが、その結果は見当たりませんでした」は認めない。
 * ことわりの形を借りて、資料に無い話や質問の数字を入れられないようにするため）。
 */
function isScopedAbsence(sentence: string) {
  return (
    SCOPED.test(sentence) &&
    ENDS_WITH_ABSENCE.test(sentence.trim()) &&
    !JOINS_ANOTHER_CLAIM.test(sentence)
  );
}

const OPENING_BRACKETS = "「『（(";
const CLOSING_BRACKETS = "」』）)";
const SENTENCE_END = "。！？!?";

/**
 * 答えを、1文ずつに分ける。句点・感嘆符・疑問符と、改行で分ける。
 * かぎかっこや丸かっこの中の句点では分けない
 * （「区は「〜予定はありません。」とは説明していません。」が、打ち消しだけの切れはしに分かれないように）。
 */
export function splitSentences(text: string) {
  const sentences: string[] = [];
  let current = "";
  let depth = 0;
  for (const char of text) {
    if (char === "\n") {
      // かっこが閉じられていなくても、行が変われば区切る。
      sentences.push(current);
      current = "";
      depth = 0;
      continue;
    }
    current += char;
    if (OPENING_BRACKETS.includes(char)) depth += 1;
    else if (CLOSING_BRACKETS.includes(char)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && SENTENCE_END.includes(char)) {
      sentences.push(current);
      current = "";
    }
  }
  sentences.push(current);
  return sentences.map((sentence) => sentence.trim()).filter(Boolean);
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

/** 箇所の頭から、文の切れ目までを抜き出す。 */
export function excerptOf(text: string, limit: number) {
  const flat = withoutCellBreaks(flatten(withoutNotes(text)));
  if (flat.length <= limit) return flat;
  const head = flat.slice(0, limit);
  const stop = head.lastIndexOf("。");
  return stop >= limit * 0.5 ? head.slice(0, stop + 1) : `${head}…`;
}

/**
 * 根拠の欄に見せる文（quote）と、列の見出しが分かっている表の行のときの、セルごとの文（cells）。
 * 表の行でなければ、fallback の文を見せる。
 */
function quoteFields(cells: QuotedCell[] | null, fallback: () => string) {
  if (!cells) return { quote: fallback() };
  return { quote: joinCells(cells), ...(hasHeader(cells) ? { cells } : {}) };
}

function relatedSources(passages: readonly Passage[]): AnswerSource[] {
  return (
    passages
      .map((passage) => ({
        passageId: passage.id,
        docId: passage.docId,
        page: passage.page,
        // 表が前の箇所から続いている箇所は、頭の1行を、列の見出しを添えて見せる。
        ...quoteFields(leadingRowCells(passage, ANSWER_LIMITS.quoteShown), () =>
          excerptOf(passage.text, ANSWER_LIMITS.relatedExcerpt)
        ),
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
  span: TextSpan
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
    if (overlapsNote(passage.text, span)) {
      rejected.push("editorial_note");
      continue;
    }
    const sentence = quoteInFullSentence(passage.text, span);
    if (!sentence) {
      rejected.push("cut_before_negation");
      continue;
    }
    // 表の1行におさまる引用は、文の切れ目でなく、セルの切れ目で見せる。
    // 行をまたぐ引用は文のまま見せるが、セルの区切り（|）は出さない。
    const shown = quoteFields(
      quotedCells(passage, span, ANSWER_LIMITS.quoteShown),
      () => withoutCellBreaks(sentence)
    );
    const key = `${passage.id}\n${shown.quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    verified.push({
      passageId: passage.id,
      docId: passage.docId,
      page: passage.page,
      ...shown,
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
function citedPassages(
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

/**
 * 答えの数字と言葉を照らす先。引用した箇所の文と見出し、その資料の名前と時期。
 * 表の見出しの行も入れる。表が前の箇所から続いている箇所は、本文に見出しの行が無く、
 * 「（仮称）旧林愛作邸地区は〜」のように列の名前で書いた答えが、根拠なしになるため。
 */
function groundingTexts(cited: readonly Cited[]) {
  const texts = cited.flatMap(({ passage, doc }) => [
    passage.context,
    passage.text,
    ...(passage.tableHeaders ?? []),
    doc?.title ?? "",
    doc?.period ?? "",
  ]);
  return [...texts, eraVariants(texts.join("\n"))];
}

/** 「区は〜」「世田谷区が〜」「区の説明です」のように、区の言葉や区がしたこととして書く言い方。 */
const WARD_SUBJECT =
  /(?:世田谷区|区)(?:は|が|も|としては|では|の説明|の考え|によると|によれば)/;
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

/**
 * 質問を「はい」「いいえ」「そのとおり」で受ける文。
 * 何を認めたのか（打ち消したのか）が質問を読まないと決まらないので、引用した箇所と照らせない
 * （意味の検査には、質問を渡していない）。まちがった前提の質問に「はい」と答えるのを止める。
 */
const REPLIES_YES_OR_NO =
  /^[・\s]*(?:(?:はい|いいえ|いえ|ええ)(?=[、。，,．.！!？?\s]|$)|そのとおり|その通り|そうです|そうではありません|ちがいます|違います)/;

/**
 * 答えを出さなかった理由（外れた検査）。ログ・API の返事・試しの道具で使う。画面には出さない。
 * measure は、外れ方の大きさ（「4/10」「2件」など）で、答えの中身をふくまない。
 * sentence・values・sentences は答えの中身なので、AIへの書き直しの指示と、試しの道具でだけ使う
 * （返事やログには出さない）。
 */
export type AnswerProblem =
  | {
      code:
        | "empty"
        | "too_long"
        | "link"
        | "no_citation"
        | "ward_attribution"
        | "answer_overlap"
        | "meaning_unchecked";
      measure: string;
    }
  | {
      code: "absence_claim" | "yes_no_reply" | "sentence_overlap";
      measure: string;
      /** 外れた文。 */
      sentence: string;
    }
  | {
      code: "number" | "date";
      measure: string;
      sentence: string;
      /** 引用した箇所に無かった数字・日付。 */
      values: string[];
    }
  | {
      code: "meaning";
      measure: string;
      /** 意味の検査で「書かれていない」とされた文。 */
      sentences: string[];
    };
export type AnswerProblemCode = AnswerProblem["code"];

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

/** その文の数字・日付のうち、照らす先に無いもの。 */
function numberProblems(
  sentence: string,
  ground: readonly string[]
): AnswerProblem[] {
  const problems: AnswerProblem[] = [];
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
  return problems;
}

/**
 * 言葉が、照らす先の言葉から離れている所。
 * 1文ごとの割合（5割）と、見た文ぜんたいの割合（wholeFloor）を見る。
 * 数えられる組が少ない短い文は、割合がぶれるので、1文ごとには見ない（ぜんたいの割合には入れる）。
 */
function overlapProblems(
  sentences: readonly string[],
  groundOf: (sentence: string) => readonly string[],
  wholeFloor: number
): AnswerProblem[] {
  const problems: AnswerProblem[] = [];
  let total = 0;
  let covered = 0;
  for (const sentence of sentences) {
    const overlap = termOverlap(sentence, groundOf(sentence));
    if (
      overlap.total >= ANSWER_LIMITS.overlapMinPairs &&
      overlap.covered / overlap.total < ANSWER_LIMITS.sentenceOverlap
    )
      problems.push({
        code: "sentence_overlap",
        measure: `${overlap.covered}/${overlap.total}`,
        sentence,
      });
    total += overlap.total;
    covered += overlap.covered;
  }
  if (total > 0 && covered / total < wholeFloor)
    problems.push({ code: "answer_overlap", measure: `${covered}/${total}` });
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
 * 機械の検査の結果と、その次の検査（意味の検査か、言葉の重なり）に使う材料。
 * problems が空でも、まだ画面に出してよいとは言えない（文の中身を、引用した箇所と照らしていない）。
 */
export type MechanicalInspection = AnswerInspection & {
  /**
   * 資料と照らす文。答えを1文ずつに分け、評価をことわる決まった1文を除いたもの。
   * 意味の検査には、この並びのまま番号を付けて渡す。
   */
  sentences: string[];
  /** 引用した箇所。 */
  cited: Passage[];
  /** その文の数字と言葉を照らす先。 */
  groundOf: (sentence: string) => readonly string[];
};

/**
 * 機械の検査：引用・長さ・リンク・資料ぜんたいに無いという言い切り・だれの言葉か・数字と日付。
 * ここで外れた答えは、意味の検査にかけるまでもなく止める。
 */
export function inspectMechanically(
  model: ModelAnswer,
  context: ResolveContext
): MechanicalInspection {
  const text = model.answer.trim();
  const { verified: sources, rejected: rejectedCitations } = inspectCitations(
    model.citations,
    context.provided
  );
  const cited = citedPassages(sources, context.provided);
  const citedWithDocuments = withDocuments(cited, context.documents);
  const base = groundingTexts(citedWithDocuments);
  // 「〜は、今回探した箇所には見当たりませんでした」と言うときだけ、質問の言葉と数字を使ってよい。
  // それ以外の文で質問の数字を認めると、利用者が書いた数字を、資料の数字のように言い直せてしまう。
  const groundOf = (sentence: string) =>
    isScopedAbsence(sentence) ? [...base, context.question] : base;
  const allSentences = splitSentences(text);
  const sentences = allSentences.filter(
    (sentence) => !isNoJudgementSentence(sentence)
  );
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
  for (const sentence of allSentences.filter(claimsAbsence))
    problems.push({ code: "absence_claim", measure: "", sentence });
  for (const sentence of allSentences)
    if (REPLIES_YES_OR_NO.test(sentence))
      problems.push({ code: "yes_no_reply", measure: "", sentence });
  if (attributesOthersToWard(allSentences, citedWithDocuments))
    problems.push({ code: "ward_attribution", measure: "" });
  for (const sentence of sentences)
    problems.push(...numberProblems(sentence, groundOf(sentence)));
  return { sources, problems, rejectedCitations, sentences, cited, groundOf };
}

function withProblems(
  { sources, problems, rejectedCitations }: MechanicalInspection,
  more: AnswerProblem[]
): AnswerInspection {
  return { sources, problems: [...problems, ...more], rejectedCitations };
}

/**
 * 機械の検査に、言葉の重なり（1文ごと5割・ぜんたい6割）を足す。
 * 意味の検査をかけられなかったときに使う。
 */
export function inspectWithOverlap(
  mechanical: MechanicalInspection
): AnswerInspection {
  return withProblems(
    mechanical,
    overlapProblems(
      mechanical.sentences,
      mechanical.groundOf,
      ANSWER_LIMITS.answerOverlap
    )
  );
}

/**
 * 機械の検査に、意味の検査の判定（mechanical.sentences の並び）を足す。
 *
 * 「書かれていない」とされた文が1つでもあれば、外れとする。
 * 判定の無い文は、確かめられていないので「書かれていない」と同じに扱う。
 *
 * 「書かれている」とされた文は、意味を確かめてあるので、言葉の重なりは見ない。
 * やさしい言いかえは重なりが小さく（「条件を満たせば」は「要件に適合する場合」とほとんど重ならない）、
 * 作り話と割合で分けられないので、低い下限も残さない。
 * 「〜は、今回探した箇所には見当たりませんでした。」の文も、検査役が「〜」を引用した箇所と照らしているので、見ない。
 *
 * それ以外の「資料の中身を言っていない」とされた文は、意味を確かめていない。
 * 決まった言い回しでできている文かどうかは機械で見られるので、言葉の重なりで見る
 * （「〜したことの判断は、お答えできません」のように、ことわる文に見せかけた作り話を通さないため）。
 * 1文ごとの5割に加えて、こうした文をまとめた割合（5割）も見る（短い文を重ねた作り話を通さないため）。
 * ひらがなだけの短い文（「うそです。」）は、言葉の重なりでは数えられないので、検査役の判定だけが頼りになる。
 */
export function inspectWithMeaning(
  mechanical: MechanicalInspection,
  verdicts: readonly MeaningVerdict[]
): AnswerInspection {
  const { sentences, groundOf } = mechanical;
  const verdictOf = (index: number) => verdicts[index] ?? "unsupported";
  const unsupported = sentences.filter(
    (_, index) => verdictOf(index) === "unsupported"
  );
  const unverified = sentences.filter(
    (sentence, index) =>
      verdictOf(index) === "no_claim" && !isScopedAbsence(sentence)
  );
  const problems = overlapProblems(
    unverified,
    groundOf,
    ANSWER_LIMITS.sentenceOverlap
  );
  if (unsupported.length > 0)
    problems.push({
      code: "meaning",
      measure: `${unsupported.length}/${sentences.length}`,
      sentences: unsupported,
    });
  return withProblems(mechanical, problems);
}

/**
 * 機械の検査に、「検査役の返事を、答えの文と1つずつ結べなかった」ことを足す。
 * 検査役は呼べているので、言葉の重なりには戻さない。どの文も確かめられていないものとして止める
 * （検査役が「書かれていない」と返していても、数がずれただけで答えが出ることのないように）。
 */
export function inspectUnchecked(
  mechanical: MechanicalInspection
): AnswerInspection {
  return withProblems(mechanical, [{ code: "meaning_unchecked", measure: "" }]);
}

/**
 * AIの答えを、機械の検査と言葉の重なりで確かめる（意味の検査は、かけない）。
 * 本番では meaning-check.ts の流れを使う。これは、テストと試しの道具が、言葉の重なりでの判定を見るためのもの。
 */
export function inspectAnswer(
  model: ModelAnswer,
  context: ResolveContext
): AnswerInspection {
  return inspectWithOverlap(inspectMechanically(model, context));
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
  /**
   * 検査の覚え書き（答えの中身はふくまない）。検査で止めたときの、外れた検査の一覧。
   * 止めていなければ空。ただし、意味の検査の流れ（meaning-check.ts）では、
   * 検査役を呼べずに言葉の重なりで判定したことの印が、答えを出したときにも入る。
   */
  diagnostics: string[];
  /** 検査で止めたときの、検査の結果。AIに理由を伝えて書き直させるのに使う。 */
  inspection?: AnswerInspection;
};

/**
 * 答え（kind が "answer"）でない返事を、決まった言葉の答えにする。答えなら null。
 * 「資料に無い」「意見は言わない」「関係のない質問」は、AIに書かせない。
 */
export function resolveFixedKind(
  model: ModelAnswer,
  context: ResolveContext
): ResolvedAnswer | null {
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
  return null;
}

/**
 * 検査の結果から、画面に出す答えを組み立てる。
 * 外れた検査があれば答えを出さず、AIが根拠に選んだ資料の文と、質問に近い箇所を見せる。
 */
export function resolveInspected(
  model: ModelAnswer,
  context: ResolveContext,
  inspection: AnswerInspection
): ResolvedAnswer {
  if (inspection.problems.length > 0)
    return {
      answer: withheld(context, WITHHELD_LINE, inspection.sources),
      diagnostics: describeInspection(inspection),
      inspection,
    };
  return {
    answer: {
      status: "answered",
      text: model.answer.trim(),
      sources: inspection.sources,
      related: [],
    },
    diagnostics: [],
  };
}

/**
 * AIの返事を、機械の検査と言葉の重なりで確かめて、画面に出してよい答えにする（意味の検査は、かけない）。
 * 本番で使うのは、意味の検査もかける meaning-check.ts の resolveAnswerWithMeaningCheck。
 * これは、言葉の重なりでの判定をテストで確かめるためのもの。
 */
export function resolveAnswerWithDiagnostics(
  model: ModelAnswer,
  context: ResolveContext
): ResolvedAnswer {
  return (
    resolveFixedKind(model, context) ??
    resolveInspected(model, context, inspectAnswer(model, context))
  );
}

export function resolveAnswer(
  model: ModelAnswer,
  context: ResolveContext
): ChatAnswer {
  return resolveAnswerWithDiagnostics(model, context).answer;
}
