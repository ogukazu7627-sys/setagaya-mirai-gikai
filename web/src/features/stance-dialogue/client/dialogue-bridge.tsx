"use client";

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronsDown,
  Coins,
  type LucideIcon,
  MessagesSquare,
  Scale,
  Store,
  Wind,
} from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { BridgeSelection, SessionPayload } from "../shared/api-types";
import { MAX_NOTE_LENGTH, MAX_SEEDS } from "../shared/schemas";
import { sideOfStance } from "../shared/side";
import {
  type BridgeChoice,
  type BridgeSeed,
  type DialogueTopic,
  type SeedIcon,
  SIDES,
} from "../shared/types";
import { Buddy } from "./buddy";
import { DialogueSteps } from "./dialogue-steps";
import {
  BridgeHeader,
  Chip,
  DialogueShell,
  ErrorNote,
  HEADING_WRAP,
  IconBadge,
  SOFT_SHADOW,
  SOFT_TEXTAREA,
  SoftCard,
} from "./dialogue-ui";
import { MaterialSources } from "./material-sources";
import { SIDE_THEME } from "./side-theme";

const SEED_ICON: Record<SeedIcon, LucideIcon> = {
  compare: Scale,
  money: Coins,
  shop: Store,
  wind: Wind,
  talk: MessagesSquare,
  lower: ChevronsDown,
};

/** 歩み寄りの種の1枚。カードのどこを押しても選べる。 */
function SeedCard({
  topic,
  seed,
  selected,
  locked,
  onToggle,
}: {
  topic: DialogueTopic;
  seed: BridgeSeed;
  selected: boolean;
  /** 上限まで選んでいて、これ以上は選べない。 */
  locked: boolean;
  onToggle: () => void;
}) {
  const Icon = SEED_ICON[seed.icon];
  return (
    <li
      className={cn(
        "relative space-y-4 rounded-[32px] p-6 transition-all",
        SOFT_SHADOW,
        selected
          ? "bg-dialogue-bridge-bg ring-4 ring-dialogue-bridge-soft"
          : "bg-white",
        locked && "opacity-60"
      )}
    >
      <div className="flex items-start gap-4">
        <IconBadge
          className={
            selected
              ? "bg-dialogue-bridge text-white"
              : "bg-dialogue-bridge-bg text-dialogue-bridge"
          }
        >
          {selected ? (
            <Check className="size-6" />
          ) : (
            <Icon className="size-6" />
          )}
        </IconBadge>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={selected}
          aria-disabled={locked || undefined}
          onClick={onToggle}
          className={cn(
            // after の覆いで、カード全体を押せる範囲にする。
            "h-auto min-w-0 flex-1 justify-start whitespace-normal rounded-none p-0 pt-2 text-left text-base leading-7 text-mirai-text after:absolute after:inset-0 after:rounded-[32px] hover:bg-transparent hover:text-mirai-text",
            HEADING_WRAP
          )}
        >
          {seed.title}
        </Button>
      </div>
      <p className="text-sm leading-7 text-mirai-text">{seed.detail}</p>
      <details
        // 選んだ案は、それぞれに残るものと残る課題を読んでから進めるよう、開いておく。
        open={selected || undefined}
        // 覆いより手前に出して、開く見出しや中のリンクを押せるようにする。
        className="group/seed relative z-10"
      >
        <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-sm font-bold text-dialogue-bridge [&::-webkit-details-marker]:hidden">
          それぞれの側に残るものと、残る課題
          <ChevronDown
            aria-hidden="true"
            className="size-4 transition-transform group-open/seed:rotate-180"
          />
        </summary>
        <div className="space-y-4 pt-4">
          <dl className="space-y-2 text-sm leading-7">
            <div className="space-y-2 rounded-3xl bg-dialogue-for-bg p-4">
              <dt className="flex items-center gap-2 font-bold text-dialogue-for">
                <Buddy who="for" size={24} />
                賛成する側に残るもの
              </dt>
              <dd className="text-mirai-text">{seed.keepsFor}</dd>
            </div>
            <div className="space-y-2 rounded-3xl bg-dialogue-against-bg p-4">
              <dt className="flex items-center gap-2 font-bold text-dialogue-against">
                <Buddy who="against" size={24} />
                反対する側に残るもの
              </dt>
              <dd className="text-mirai-text">{seed.keepsAgainst}</dd>
            </div>
            <div className="space-y-2 rounded-3xl bg-mirai-surface-gray p-4">
              <dt className="font-bold text-mirai-text-secondary">
                それでも残る課題
              </dt>
              <dd className="text-mirai-text">{seed.openIssue}</dd>
            </div>
          </dl>
          <MaterialSources
            topic={topic}
            ids={seed.materialIds}
            heading="この案のもとになった記録"
          />
        </div>
      </details>
    </li>
  );
}

/** まとめ役の画面。両方の側が守りたいものを並べ、歩み寄れる点を選ぶ。 */
export function DialogueBridge({
  topic,
  session,
  busy,
  error,
  onSubmit,
}: {
  topic: DialogueTopic;
  session: SessionPayload;
  busy: boolean;
  error: string | null;
  onSubmit: (selection: BridgeSelection) => void;
}) {
  const userSide = sideOfStance(session.stance);
  const [choice, setChoice] = useState<BridgeChoice>(
    session.bridge?.bridgeChoice ?? "bridge"
  );
  const [seedIds, setSeedIds] = useState<string[]>(
    session.bridge?.seedIds ?? []
  );
  const [note, setNote] = useState(session.bridge?.note ?? "");
  const noteId = useId();
  const atMax = seedIds.length >= MAX_SEEDS;
  const toggleSeed = (id: string) =>
    setSeedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < MAX_SEEDS
          ? [...current, id]
          : current
    );
  const canSubmit =
    choice === "no_bridge" || seedIds.length > 0 || note.trim().length > 0;

  return (
    <DialogueShell>
      <div className="px-2">
        <DialogueSteps current={3} />
      </div>
      <BridgeHeader chip="まとめ役" title="歩み寄れる点は、ありそうですか。">
        <p className="text-base leading-8 text-mirai-text">
          ここからは、どちらの側にも立たずに進めます。両方を少しずつ守れる進め方があるか、探してみてください。
        </p>
      </BridgeHeader>

      <SoftCard className="space-y-4">
        <h2 className="text-lg font-bold text-mirai-text">
          ふたつの側が守りたいもの
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {SIDES.map((side) => (
            <div
              key={side}
              className={cn("space-y-4 rounded-3xl p-4", SIDE_THEME[side].bg)}
            >
              <div className="flex items-center gap-2">
                <Buddy who={side} size={40} />
                <h3 className={cn("text-sm font-bold", SIDE_THEME[side].text)}>
                  {topic.sides[side].label}する側
                </h3>
              </div>
              <p className="text-sm leading-7 text-mirai-text">
                {topic.sides[side].coreValue}
              </p>
              {side === userSide && (
                <Chip className="bg-white text-mirai-text-secondary">
                  あなたの出発点
                </Chip>
              )}
            </div>
          ))}
        </div>
      </SoftCard>

      {choice === "bridge" ? (
        <section className="space-y-4">
          <div className="space-y-2 px-2 pt-2">
            <h2 className="text-xl font-bold text-mirai-text">歩み寄りの種</h2>
            <p className="text-sm leading-7 text-mirai-text-secondary">
              議会や審議会、意見書で実際に出ている考え方です。「これなら」と思えるものを
              {MAX_SEEDS}つまで選べます。
            </p>
            <p
              aria-live="polite"
              className="text-sm font-bold leading-7 text-dialogue-bridge"
            >
              {atMax &&
                `${MAX_SEEDS}つ選びました。入れかえるときは、選んだカードをもう一度押して外してください。`}
            </p>
          </div>
          <ul className="space-y-4">
            {topic.seeds.map((seed) => {
              const selected = seedIds.includes(seed.id);
              return (
                <SeedCard
                  key={seed.id}
                  topic={topic}
                  seed={seed}
                  selected={selected}
                  locked={atMax && !selected}
                  onToggle={() => toggleSeed(seed.id)}
                />
              );
            })}
          </ul>
        </section>
      ) : (
        <SoftCard className="space-y-2">
          <h2 className="text-xl font-bold text-mirai-text">
            いまは歩み寄れない
          </h2>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            それもひとつの答えです。無理に折衷案を作ることはしません。
          </p>
        </SoftCard>
      )}

      <SoftCard className="space-y-2">
        <label
          htmlFor={noteId}
          className="block text-base font-bold text-mirai-text"
        >
          {choice === "bridge"
            ? "自分の言葉で足す"
            : "歩み寄れない理由や、何が分かれば考え直せるか"}
        </label>
        <p className="text-sm leading-7 text-mirai-text-secondary">
          書かなくても進めます。個人が分かることは書かないでください。
        </p>
        <Textarea
          id={noteId}
          value={note}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(event) => setNote(event.target.value)}
          rows={4}
          className={cn("min-h-32", SOFT_TEXTAREA)}
        />
      </SoftCard>

      <div className="space-y-4">
        <ErrorNote message={error} />
        <Button
          type="button"
          disabled={busy || !canSubmit}
          onClick={() =>
            onSubmit({
              bridgeChoice: choice,
              seedIds: choice === "bridge" ? seedIds : [],
              note: note.trim(),
            })
          }
          className="h-14 w-full text-base"
        >
          {busy ? "まとめています…" : "1枚のカードにまとめる"}
          {!busy && <ArrowRight aria-hidden="true" className="size-4" />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() =>
            setChoice(choice === "bridge" ? "no_bridge" : "bridge")
          }
          className="w-full text-mirai-text-secondary"
        >
          {choice === "bridge"
            ? "いまは歩み寄れない、を選ぶ"
            : "歩み寄りの種を見直す"}
        </Button>
      </div>
    </DialogueShell>
  );
}
