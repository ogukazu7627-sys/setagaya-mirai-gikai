import { CircleHelp } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { DialogueCard, Side } from "../shared/types";
import { Buddy } from "./buddy";
import { cardFieldWho } from "./card-fields";
import { SOFT_SHADOW } from "./dialogue-ui";

/** カードの欄ごとの小さな顔。だれの話を書く欄かを見分けられるようにする。 */
export function CardFieldMark({
  field,
  userSide,
}: {
  field: keyof DialogueCard;
  userSide: Side;
}) {
  const who = cardFieldWho(field, userSide);
  if (who) return <Buddy who={who} size={24} />;
  return (
    <CircleHelp
      aria-hidden="true"
      className="size-6 shrink-0 text-mirai-text-muted"
    />
  );
}

/** はがきのような1枚。上の帯に題と3人の顔、下に中身。 */
export function CardSheet({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "animate-dialogue-pop overflow-hidden rounded-[32px] bg-white",
        SOFT_SHADOW
      )}
    >
      <div className="flex items-center gap-4 bg-dialogue-bridge-bg px-6 py-4">
        <p className="min-w-0 flex-1 text-sm font-bold text-dialogue-bridge">
          {title}
        </p>
        <span className="flex shrink-0 items-center">
          <Buddy who="for" size={32} />
          <Buddy who="bridge" size={32} className="-ml-2" />
          <Buddy who="against" size={32} className="-ml-2" />
        </span>
      </div>
      <div className="space-y-6 p-6">{children}</div>
    </div>
  );
}
