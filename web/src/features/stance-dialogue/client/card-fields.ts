import type { DialogueCard } from "../shared/types";

/** カードの項目の見出し。「歩み寄れない」を選んだときは、折衷案の欄の呼び名を変える。 */
export function cardFieldLabels(
  noBridge: boolean
): Record<keyof DialogueCard, string> {
  return {
    startingPoint: "私の出発点",
    understood: "向こう側の話で、もっともだと思ったこと",
    proposal: noBridge ? "いまは歩み寄れない理由" : "私の折衷案",
    openQuestion: "まだ残る問い",
  };
}

export const CARD_FIELD_ORDER = [
  "startingPoint",
  "understood",
  "proposal",
  "openQuestion",
] as const satisfies readonly (keyof DialogueCard)[];
