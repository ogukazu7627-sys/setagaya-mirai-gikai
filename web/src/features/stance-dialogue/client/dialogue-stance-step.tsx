"use client";

import {
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  Footprints,
  House,
  type LucideIcon,
  Wind,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_REASONS } from "../shared/schemas";
import { oppositeSide, sideOfStance } from "../shared/side";
import {
  type DialogueTopic,
  type PremiseIcon,
  type Side,
  STANCES,
  type Stance,
} from "../shared/types";
import { Buddy } from "./buddy";
import { ChoiceChip } from "./choice-chip";
import {
  Chip,
  DialogueShell,
  ErrorNote,
  HEADING_WRAP,
  IconBadge,
  PAGE_HEADING,
  SoftCard,
} from "./dialogue-ui";
import { MaterialSources } from "./material-sources";
import { SIDE_THEME, UNSELECTED_CHOICE } from "./side-theme";

const PREMISE_ICON: Record<PremiseIcon, LucideIcon> = {
  height: Building2,
  homes: House,
  walk: Footprints,
  wind: Wind,
};

/**
 * 計画のあらまし。立場を選ぶ前に、話し合いの手がかりになる事実をひと目で確かめられるようにする。
 * 並べる事実は、どちらの側にも寄せない（題材のデータ側で決めている）。
 */
function PremiseCard({ topic }: { topic: DialogueTopic }) {
  // 同じ材料から2つの事実を出すことがあるので、出どころの札は重ねない。
  const sourceIds = [
    ...new Set([
      ...topic.premise.map((item) => item.materialId),
      topic.status.materialId,
    ]),
  ];
  return (
    <SoftCard className="space-y-4">
      <h2 className="text-lg font-bold text-mirai-text">まず、いまの状況</h2>
      <dl className="space-y-2">
        {topic.premise.map((item) => {
          const Icon = PREMISE_ICON[item.icon];
          return (
            <div
              key={item.label}
              className="flex items-center gap-2 rounded-3xl bg-dialogue-me-bg p-2 pr-4"
            >
              <dt className="flex min-w-0 flex-1 items-center gap-2 text-sm text-mirai-text-secondary">
                <IconBadge className="size-10 bg-white text-primary-strong">
                  <Icon className="size-5" />
                </IconBadge>
                {item.label}
              </dt>
              <dd className="shrink-0 text-right">
                <span className="block text-lg font-bold text-mirai-text">
                  {item.value}
                </span>
                {item.note && (
                  <span className="block text-xs leading-5 text-mirai-text-secondary">
                    {item.note}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="flex gap-2 px-2 text-sm leading-6 text-mirai-text-secondary">
        <CalendarClock
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-primary-strong"
        />
        {topic.status.text}
      </p>
      <details className="group/more rounded-3xl bg-mirai-surface-gray">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-4 text-sm font-bold text-mirai-text [&::-webkit-details-marker]:hidden">
          <span className="flex-1">くわしく読む</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform group-open/more:rotate-180"
          />
        </summary>
        <div className="space-y-4 px-4 pb-4">
          <ul className="space-y-2 text-sm leading-7 text-mirai-text">
            {topic.premise.map((item) => (
              <li key={item.label}>{item.text}</li>
            ))}
          </ul>
          <MaterialSources topic={topic} ids={sourceIds} heading="出どころ" />
          <p className="text-xs text-mirai-text-muted">{topic.statusNote}</p>
        </div>
      </details>
    </SoftCard>
  );
}

/**
 * このあと話す相手の紹介。
 * 両側の声を同じ数だけ用意していて、区に届いた意見の割合とは違うことも、始める前にここで伝える。
 */
function CounterpartPreview({
  topic,
  side,
}: {
  topic: DialogueTopic;
  /** 相手の側（利用者が選んだ側の反対）。 */
  side: Side;
}) {
  const theme = SIDE_THEME[side];
  return (
    <section
      className={cn(
        "animate-dialogue-pop space-y-4 rounded-[32px] p-6",
        theme.bg
      )}
    >
      <div className="flex items-center gap-4">
        <Buddy who={side} size={64} className="animate-dialogue-float" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className={cn("text-base font-bold leading-7", theme.text)}>
            このあとの相手は、
            {topic.sides[side].counterpartName}です。
          </p>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            あなたとは逆の立場から、はっきり意見を言います。実在の人ではありません。
          </p>
        </div>
      </div>
      <div className="space-y-2 rounded-3xl bg-white p-4">
        <h3 className="text-xs font-bold text-mirai-text-secondary">
          声の数について
        </h3>
        <p className="text-sm leading-6 text-mirai-text">
          {topic.balanceNote.text}
        </p>
        <MaterialSources
          topic={topic}
          ids={[topic.balanceNote.materialId]}
          heading="区の整理"
        />
      </div>
    </section>
  );
}

/** 立場を4段階から選び、理由を2つまで挙げる。 */
export function DialogueStanceStep({
  topic,
  busy,
  error,
  onSubmit,
}: {
  topic: DialogueTopic;
  busy: boolean;
  error: string | null;
  onSubmit: (stance: Stance, reasonIds: string[]) => void;
}) {
  const [stance, setStance] = useState<Stance | null>(null);
  const [reasonIds, setReasonIds] = useState<string[]>([]);
  const side = stance ? sideOfStance(stance) : null;
  const reasons = topic.reasons.filter((reason) => reason.side === side);

  const choose = (next: Stance) => {
    // 賛成と反対では理由の選択肢が違うので、側が変わったら選び直してもらう。
    if (!stance || sideOfStance(next) !== sideOfStance(stance))
      setReasonIds([]);
    setStance(next);
  };
  const toggleReason = (id: string) =>
    setReasonIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < MAX_REASONS
          ? [...current, id]
          : current
    );

  return (
    <DialogueShell>
      <header className="space-y-4 px-2">
        <Chip className="bg-primary-strong text-white">立場を選ぶ</Chip>
        <h1 className={PAGE_HEADING}>{topic.question}</h1>
      </header>

      <PremiseCard topic={topic} />

      <SoftCard className="space-y-6">
        <div className="space-y-2">
          <h2
            className={cn(
              "text-lg font-bold leading-snug text-mirai-text",
              HEADING_WRAP
            )}
          >
            あなたの考えに近いのは、どれですか。
          </h2>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            迷っている人は、いまの気持ちに近いほうを選んでください。あとで変わっても構いません。
          </p>
        </div>
        <fieldset className="min-w-0 space-y-4">
          <legend className="sr-only">あなたの立場</legend>
          {STANCES.map((option) => {
            const selected = stance === option;
            const optionSide = sideOfStance(option);
            const theme = SIDE_THEME[optionSide];
            return (
              <Button
                key={option}
                type="button"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => choose(option)}
                className={cn(
                  "h-auto min-h-20 w-full justify-start gap-2 whitespace-normal rounded-3xl px-4 py-4 text-base transition-all",
                  selected ? cn("ring-4", theme.selected) : UNSELECTED_CHOICE
                )}
              >
                <Buddy
                  who={optionSide}
                  size={48}
                  className={cn(
                    "transition-transform",
                    selected && "scale-110"
                  )}
                />
                <span className="min-w-0 flex-1 pl-2 text-left">
                  {topic.stanceLabels[option]}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full",
                    selected ? cn(theme.dot, "text-white") : "bg-white"
                  )}
                >
                  {selected && <Check className="size-4" />}
                </span>
              </Button>
            );
          })}
        </fieldset>
      </SoftCard>

      {stance && side && (
        <>
          <SoftCard className="space-y-4">
            <h2 className="text-xl font-bold text-mirai-text">
              そう考える理由は？
            </h2>
            <p className="text-sm leading-7 text-mirai-text-secondary">
              近いものを{MAX_REASONS}
              つまで選べます。あてはまるものが無ければ、選ばずに進めます。
            </p>
            <ul className="flex flex-wrap gap-2">
              {reasons.map((reason) => (
                <li key={reason.id}>
                  <ChoiceChip
                    selected={reasonIds.includes(reason.id)}
                    theme={SIDE_THEME[side]}
                    onClick={() => toggleReason(reason.id)}
                  >
                    {reason.label}
                  </ChoiceChip>
                </li>
              ))}
            </ul>
          </SoftCard>

          <CounterpartPreview topic={topic} side={oppositeSide(side)} />

          <ErrorNote message={error} />
          <Button
            type="button"
            disabled={busy}
            onClick={() => onSubmit(stance, reasonIds)}
            className="h-14 w-full text-base"
          >
            {busy ? "準備しています…" : "この立場で話しはじめる"}
            {!busy && <ArrowRight aria-hidden="true" className="size-4" />}
          </Button>
        </>
      )}
    </DialogueShell>
  );
}
