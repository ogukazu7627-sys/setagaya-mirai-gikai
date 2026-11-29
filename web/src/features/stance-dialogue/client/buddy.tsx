import Image from "next/image";
import { cn } from "@/lib/utils";
import type { DialogueWho } from "./side-theme";

const BUDDY_SRC: Record<DialogueWho, string> = {
  for: "/img/stance-dialogue/buddy-for.svg",
  against: "/img/stance-dialogue/buddy-against.svg",
  bridge: "/img/stance-dialogue/buddy-bridge.svg",
};

/**
 * 賛成側・反対側・まとめ役のキャラクター。
 * だれが話しているかを顔で見分けられるようにする飾りなので、読み上げには出さない。
 */
export function Buddy({
  who,
  size = 40,
  className,
}: {
  who: DialogueWho;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={BUDDY_SRC[who]}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full", className)}
    />
  );
}
