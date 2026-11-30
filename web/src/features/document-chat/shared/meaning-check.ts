import {
  citedPassages,
  claimSentences,
  type ResolveContext,
  type ResolvedAnswer,
  resolveAnswerWithDiagnostics,
} from "./resolve-answer";
import type {
  MeaningCheckOutput,
  MeaningVerdict,
  ModelAnswer,
} from "./schemas";
import type { Passage } from "./types";

/**
 * 意味の検査：答えの1文1文が、引用した箇所に書かれていることと同じ意味かを、
 * 2回めのAI呼び出しで確かめる。
 *
 * 機械の検査（引用・数字・日付など）は、文の意味までは見られない。
 * 資料の言葉を使ったまま意味を逆にした文（資料は「予定はありません」、答えは「予定です」）は、
 * 言葉の重なりが大きいので、機械では止められない。そこを確かめるのが、この検査。
 *
 * 検査役のAIに渡すのは、答えの文と、引用した箇所の文だけ（質問や、これまでのやりとりは渡さない）。
 */

export type MeaningCheckInput = {
  /** 答えの文。1文ずつ（claimSentences の並び）。 */
  sentences: string[];
  /** 答えが引用した箇所（引用がそのままの文字であると確かめたもの）。 */
  cited: Passage[];
};

/**
 * 検査役のAIを呼ぶ。
 * かけられなかったとき（AIを呼べない・利用上限・返事の形が合わない）は、null を返す。
 */
export type CheckMeaning = (
  input: MeaningCheckInput
) => Promise<MeaningCheckOutput | null>;

/** 意味の検査をかけられず、言葉の重なりで判定したことを示す、検査の結果の印。 */
export const MEANING_UNAVAILABLE = "meaning unavailable";

/**
 * 検査役の返事を、文の並びどおりの判定にする。
 * 番号が 1 から文の数までちょうど1つずつそろっていなければ、検査できなかったものとして null を返す
 * （一部の文だけの判定で、答えを通さないため）。
 */
export function readMeaningVerdicts(
  output: MeaningCheckOutput | null,
  count: number
): MeaningVerdict[] | null {
  if (!output || output.verdicts.length !== count) return null;
  const byNumber = new Map(
    output.verdicts.map(({ n, verdict }) => [n, verdict])
  );
  const verdicts: MeaningVerdict[] = [];
  for (let n = 1; n <= count; n += 1) {
    const verdict = byNumber.get(n);
    if (!verdict) return null;
    verdicts.push(verdict);
  }
  return verdicts;
}

/**
 * AIの返事を、機械の検査と意味の検査にかけて、画面に出してよい答えにする。
 *
 * 1. 機械の検査（引用・数字・日付・言い切り・だれの言葉か・長さとリンク）。外れたら、そこで止める。
 * 2. 通った答えだけを、意味の検査にかける。「書かれていない」とされた文が1つでもあれば、止める。
 * 3. 意味の検査をかけられなかったときは、言葉の重なり（1文ごと5割・ぜんたい6割）で判定する。
 */
export async function resolveAnswerWithMeaningCheck(
  model: ModelAnswer,
  context: ResolveContext,
  checkMeaning: CheckMeaning
): Promise<ResolvedAnswer> {
  const mechanical = resolveAnswerWithDiagnostics(model, context, {
    by: "numbers",
  });
  if (mechanical.answer.status !== "answered") return mechanical;

  const sentences = claimSentences(model.answer);
  const verdicts =
    sentences.length === 0
      ? []
      : readMeaningVerdicts(
          await checkMeaning({
            sentences,
            cited: citedPassages(mechanical.answer.sources, context.provided),
          }),
          sentences.length
        );
  if (verdicts)
    return resolveAnswerWithDiagnostics(model, context, {
      by: "meaning",
      verdicts,
    });

  const fallback = resolveAnswerWithDiagnostics(model, context);
  return {
    ...fallback,
    diagnostics: [...fallback.diagnostics, MEANING_UNAVAILABLE],
  };
}

/** どの文にも同じ判定を付けた、検査役の返事（AIを使わない見本と、テストで使う）。 */
export function sameVerdictForAll(
  count: number,
  verdict: MeaningVerdict
): MeaningCheckOutput {
  return {
    verdicts: Array.from({ length: count }, (_, index) => ({
      n: index + 1,
      verdict,
    })),
  };
}
