import type { Side } from "../shared/types";

export type DialogueWho = Side | "bridge";

export type SideTheme = {
  text: string;
  bg: string;
  dot: string;
  /** 選んだ札の色。ボタンにマウスを乗せたときの色に負けないよう、hover も同じ色で書く。 */
  selected: string;
};

/** 賛成側・反対側・まとめ役を見分ける色。Tailwind が拾えるよう、クラス名は書ききる。 */
export const SIDE_THEME: Record<DialogueWho, SideTheme> = {
  for: {
    text: "text-dialogue-for",
    bg: "bg-dialogue-for-bg",
    dot: "bg-dialogue-for",
    selected:
      "bg-dialogue-for-bg text-dialogue-for ring-dialogue-for-soft hover:bg-dialogue-for-bg hover:text-dialogue-for",
  },
  against: {
    text: "text-dialogue-against",
    bg: "bg-dialogue-against-bg",
    dot: "bg-dialogue-against",
    selected:
      "bg-dialogue-against-bg text-dialogue-against ring-dialogue-against-soft hover:bg-dialogue-against-bg hover:text-dialogue-against",
  },
  bridge: {
    text: "text-dialogue-bridge",
    bg: "bg-dialogue-bridge-bg",
    dot: "bg-dialogue-bridge",
    selected:
      "bg-dialogue-bridge-bg text-dialogue-bridge ring-dialogue-bridge-soft hover:bg-dialogue-bridge-bg hover:text-dialogue-bridge",
  },
};

/** まだ選んでいない札の色。 */
export const UNSELECTED_CHOICE =
  "bg-mirai-surface-gray text-mirai-text hover:bg-mirai-surface-grouped hover:text-mirai-text";
