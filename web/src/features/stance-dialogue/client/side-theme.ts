import type { Side } from "../shared/types";

/** 賛成側・反対側・まとめ役を見分ける色。Tailwind が拾えるよう、クラス名は書ききる。 */
export const SIDE_THEME: Record<
  Side | "bridge",
  { text: string; bg: string; border: string; dot: string }
> = {
  for: {
    text: "text-dialogue-for",
    bg: "bg-dialogue-for-bg",
    border: "border-dialogue-for",
    dot: "bg-dialogue-for",
  },
  against: {
    text: "text-dialogue-against",
    bg: "bg-dialogue-against-bg",
    border: "border-dialogue-against",
    dot: "bg-dialogue-against",
  },
  bridge: {
    text: "text-dialogue-bridge",
    bg: "bg-dialogue-bridge-bg",
    border: "border-dialogue-bridge",
    dot: "bg-dialogue-bridge",
  },
};
