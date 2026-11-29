import {
  GENERATION_FAILED_LINE,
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
import type { ModelAnswer } from "./schemas";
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
 * AIの文をそのまま信じない。次のことを機械で確かめ、ひとつでも外れたら答えを出さず、
 * 資料の文そのもの（近い箇所）を見せる。
 * 1. 引用が、AIに渡した箇所に、そのままの文字である（否定の手前で切った引用は認めない）
 * 2. 答えの中の数字・日付が、引用した箇所にある（質問に書かれた数字は根拠にしない）
 * 3. 答えの言葉が、引用した箇所の言葉と重なっている（引用と関係のない話を止める）
 * 4. 「資料には書かれていない」と言い切っていない（AIが読んだのは資料の一部だけなので）
 * 5. 参加者や所有者の言葉だけを根拠に、「区は〜」と書いていない
 * 6. 長すぎない、リンクを書いていない
 *
 * 確かめられるのは、文字・数字・言葉の重なりまで。
 * 文の意味が資料と同じか（言いかえで意味が変わっていないか）までは、機械では確かめられない。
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
  /** 1文ごとの、言葉の重なりの下限。これより低い文があれば、答えを出さない。 */
  sentenceOverlap: 0.5,
  /** 答えぜんたいの、言葉の重なりの下限。 */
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

/** 箇所の頭から、文の切れ目までを抜き出す。 */
export function excerptOf(text: string, limit: number) {
  const flat = flatten(text);
  if (flat.length <= limit) return flat;
  const head = flat.slice(0, limit);
  const stop = head.lastIndexOf("。");
  return stop >= limit * 0.5 ? head.slice(0, stop + 1) : `${head}…`;
}

function relatedSources(passages: readonly Passage[]): AnswerSource[] {
  return passages.slice(0, ANSWER_LIMITS.related).map((passage) => ({
    passageId: passage.id,
    docId: passage.docId,
    page: passage.page,
    quote: excerptOf(passage.text, ANSWER_LIMITS.relatedExcerpt),
    context: passage.context,
    fromImage: passage.fromImage,
  }));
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
  const whole = flatten(passageText.slice(start, Math.max(end, span.end)));
  if (whole.length <= ANSWER_LIMITS.quoteShown) return whole;
  const shown = flatten(passageText.slice(span.start, span.end));
  return tail.trim() ? `${shown}…` : shown;
}

/** AIが示した引用のうち、渡した箇所にそのままの文字であるものだけを残す。 */
export function verifyCitations(
  citations: ModelAnswer["citations"],
  provided: readonly Passage[]
): AnswerSource[] {
  const byId = new Map(provided.map((passage) => [passage.id, passage]));
  const seen = new Set<string>();
  const verified: AnswerSource[] = [];
  for (const citation of citations) {
    const passage = byId.get(citation.passageId.trim());
    if (!passage) continue;
    const length = normalizeForMatch(citation.quote).length;
    if (length < ANSWER_LIMITS.quoteMin || length > ANSWER_LIMITS.quoteMax)
      continue;
    const span = findQuoteSpan(passage.text, citation.quote);
    if (!span) continue;
    // 〔 〕は、文字に起こすときに付けた注記。資料の文ではないので、引用にしない。
    if (/[〔〕]/.test(passage.text.slice(span.start, span.end))) continue;
    const quote = quoteInFullSentence(passage.text, span);
    if (!quote) continue;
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
    if (verified.length >= ANSWER_LIMITS.sources) break;
  }
  return verified;
}

type Cited = { passage: Passage; doc?: SourceDocument };

function citedPassages(
  sources: readonly AnswerSource[],
  context: ResolveContext
): Cited[] {
  const passages = new Map(
    context.provided.map((passage) => [passage.id, passage])
  );
  const documents = new Map(context.documents.map((doc) => [doc.id, doc]));
  return sources.flatMap((source) => {
    const passage = passages.get(source.passageId);
    return passage ? [{ passage, doc: documents.get(passage.docId) }] : [];
  });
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

/** 答えの文が、引用した箇所で裏づけられているか（数字・日付・言葉の重なり）。 */
function isGrounded(
  sentences: readonly string[],
  cited: readonly Cited[],
  question: string
) {
  const base = groundingTexts(cited);
  let total = 0;
  let covered = 0;
  for (const sentence of sentences) {
    // 「〜は、今回探した箇所には見当たりませんでした」と言うときだけ、質問の言葉と数字を使ってよい。
    // それ以外の文で質問の数字を認めると、利用者が書いた数字を、資料の数字のように言い直せてしまう。
    const ground = isScopedAbsence(sentence) ? [...base, question] : base;
    if (
      findUngroundedNumbers(sentence, ground).length > 0 ||
      findUngroundedKanjiNumbers(sentence, ground).length > 0 ||
      findUngroundedDates(sentence, ground).length > 0
    )
      return false;
    const overlap = termOverlap(sentence, ground);
    if (
      overlap.total >= ANSWER_LIMITS.overlapMinPairs &&
      overlap.covered / overlap.total < ANSWER_LIMITS.sentenceOverlap
    )
      return false;
    total += overlap.total;
    covered += overlap.covered;
  }
  return total === 0 || covered / total >= ANSWER_LIMITS.answerOverlap;
}

function withheld(context: ResolveContext, line = WITHHELD_LINE): ChatAnswer {
  const related = relatedSources(context.nearest);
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

export function resolveAnswer(
  model: ModelAnswer,
  context: ResolveContext
): ChatAnswer {
  if (model.kind === "out_of_scope")
    return {
      status: "out_of_scope",
      text: outOfScopeLine(context.subject),
      sources: [],
      related: [],
    };
  if (model.kind === "no_opinion")
    return {
      status: "no_opinion",
      text: NO_OPINION_LINE,
      sources: [],
      related: [],
    };
  // 探し直しを2回たのまれたときも、見つからなかったものとして扱う。
  if (model.kind === "not_found" || model.kind === "search")
    return {
      status: "not_found",
      text: NOT_FOUND_LINE,
      sources: [],
      related: relatedSources(context.nearest),
    };

  const text = model.answer.trim();
  const sources = verifyCitations(model.citations, context.provided);
  const cited = citedPassages(sources, context);
  const sentences = splitSentences(text);
  if (
    text.length === 0 ||
    text.length > ANSWER_LIMITS.text ||
    LINK.test(text) ||
    sources.length === 0 ||
    sentences.some(claimsAbsence) ||
    attributesOthersToWard(sentences, cited) ||
    !isGrounded(sentences, cited, context.question)
  )
    return withheld(context);
  return { status: "answered", text, sources, related: [] };
}
