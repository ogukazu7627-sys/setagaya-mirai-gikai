import { oppositeSide } from "../shared/side";
import type { DialogueCard, Side } from "../shared/types";
import type { DialogueWho } from "./side-theme";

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

/**
 * カードの欄に添える顔。だれの話を書く欄かを見分けるためのもの。
 * 出発点は自分の側、もっともだと思ったことは向こう側、折衷案（歩み寄れない理由も）はまとめ役。
 * 残る問いは、だれの側でもないので顔を付けない。
 */
export function cardFieldWho(
  field: keyof DialogueCard,
  userSide: Side
): DialogueWho | null {
  if (field === "startingPoint") return userSide;
  if (field === "understood") return oppositeSide(userSide);
  if (field === "proposal") return "bridge";
  return null;
}
