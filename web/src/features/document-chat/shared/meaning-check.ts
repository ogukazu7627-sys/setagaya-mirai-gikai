import {
  type AnswerProblem,
  inspectMechanically,
  inspectUnchecked,
  inspectWithMeaning,
  inspectWithOverlap,
  type ResolveContext,
  type ResolvedAnswer,
  resolveFixedKind,
  resolveInspected,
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
  /** 答えの文。1文ずつ。 */
  sentences: string[];
  /** 答えが引用した箇所（引用がそのままの文字であると確かめたもの）。 */
  cited: Passage[];
};

/** 検査役のAIを呼ぶ。呼べなかったとき（失敗・時間切れ・利用上限）は、null を返す。 */
export type CheckMeaning = (
  input: MeaningCheckInput
) => Promise<MeaningCheckOutput | null>;

/** 意味の検査をかけられず、言葉の重なりで判定したことを示す、検査の覚え書き。 */
export const MEANING_UNAVAILABLE = "meaning unavailable";

export type CheckedAnswer = ResolvedAnswer & {
  /** 検査役を呼べず、かわりに言葉の重なりで判定した。 */
  meaningUnavailable?: true;
};

/** 判定の並びを、検査役の返事の形（番号は1から）にする。readMeaningVerdicts の逆。 */
export function toMeaningCheckOutput(
  verdicts: readonly MeaningVerdict[]
): MeaningCheckOutput {
  return {
    verdicts: verdicts.map((verdict, index) => ({ n: index + 1, verdict })),
  };
}

/**
 * 検査役の返事を、文の並びどおりの判定にする。
 * 番号が 1 から文の数までちょうど1つずつそろっていなければ、検査できなかったものとして null を返す
 * （一部の文だけの判定で、答えを通さないため）。
 */
export function readMeaningVerdicts(
  output: MeaningCheckOutput,
  count: number
): MeaningVerdict[] | null {
  if (output.verdicts.length !== count) return null;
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
 *    検査役の返事を、答えの文と1つずつ結べなかったとき（数や番号が合わない）も、止める。
 * 3. 検査役を呼べなかったときは、言葉の重なり（1文ごと5割・ぜんたい6割）で判定する。
 *    このときは、答えを出していても、検査の覚え書きに「meaning unavailable」が入る。
 */
export async function resolveAnswerWithMeaningCheck(
  model: ModelAnswer,
  context: ResolveContext,
  checkMeaning: CheckMeaning
): Promise<CheckedAnswer> {
  const fixed = resolveFixedKind(model, context);
  if (fixed) return fixed;

  const mechanical = inspectMechanically(model, context);
  const { sentences, cited } = mechanical;
  // 機械の検査で外れた答えと、照らす文の無い答え（評価をことわる決まった1文だけ）は、検査役にかけない。
  if (mechanical.problems.length > 0 || sentences.length === 0)
    return resolveInspected(model, context, mechanical);

  const output = await checkMeaning({ sentences, cited });
  if (!output) {
    const byOverlap = resolveInspected(
      model,
      context,
      inspectWithOverlap(mechanical)
    );
    return {
      ...byOverlap,
      diagnostics: [...byOverlap.diagnostics, MEANING_UNAVAILABLE],
      meaningUnavailable: true,
    };
  }
  const verdicts = readMeaningVerdicts(output, sentences.length);
  return resolveInspected(
    model,
    context,
    verdicts
      ? inspectWithMeaning(mechanical, verdicts)
      : inspectUnchecked(mechanical)
  );
}

/** 検査役が止めた（書かれていないと判定した、または1文ずつ確かめられなかった）ことを示す外れか。 */
export function isMeaningProblem(problem: AnswerProblem) {
  return problem.code === "meaning" || problem.code === "meaning_unchecked";
}
