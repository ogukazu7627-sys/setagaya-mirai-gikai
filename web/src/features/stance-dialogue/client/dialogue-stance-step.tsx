"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_REASONS } from "../shared/schemas";
import { oppositeSide, sideOfStance } from "../shared/side";
import { type DialogueTopic, STANCES, type Stance } from "../shared/types";
import { SIDE_THEME } from "./side-theme";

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
    <div className="bg-white">
      <div className="mx-auto max-w-2xl space-y-12 px-6 pb-24 pt-12">
        <header className="space-y-4">
          <p className="text-sm font-bold text-primary-strong">立場を選ぶ</p>
          <h1 className="text-2xl font-bold leading-snug text-mirai-text">
            {topic.question}
          </h1>
          <p className="text-base font-bold leading-8 text-mirai-text">
            あなたの考えに近いのは、どれですか。
          </p>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            迷っている人は、いまの気持ちに近いほうを選んでください。あとで変わっても構いません。
          </p>
        </header>

        <fieldset className="space-y-4">
          <legend className="sr-only">あなたの立場</legend>
          {STANCES.map((option) => {
            const selected = stance === option;
            const theme = SIDE_THEME[sideOfStance(option)];
            return (
              <Button
                key={option}
                type="button"
                variant="outline"
                aria-pressed={selected}
                onClick={() => choose(option)}
                className={cn(
                  "h-16 w-full justify-start gap-4 rounded-2xl border-2 px-6 text-base",
                  selected
                    ? cn(theme.border, theme.bg, theme.text)
                    : "border-mirai-border text-mirai-text"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-4 shrink-0 rounded-full", theme.dot)}
                />
                <span className="flex-1 text-left">
                  {topic.stanceLabels[option]}
                </span>
                {selected && <Check aria-hidden="true" className="size-6" />}
              </Button>
            );
          })}
        </fieldset>

        {stance && side && (
          <section className="space-y-8">
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-mirai-text">
                そう考える理由は？
              </h2>
              <p className="text-sm leading-7 text-mirai-text-secondary">
                近いものを{MAX_REASONS}
                つまで選べます。あてはまるものが無ければ、選ばずに進めます。
              </p>
              <ul className="flex flex-wrap gap-2">
                {reasons.map((reason) => {
                  const selected = reasonIds.includes(reason.id);
                  return (
                    <li key={reason.id}>
                      <Button
                        type="button"
                        variant="outline"
                        aria-pressed={selected}
                        onClick={() => toggleReason(reason.id)}
                        className={cn(
                          "h-auto min-h-12 whitespace-normal rounded-full border px-4 py-2 text-left text-sm",
                          selected
                            ? cn(
                                SIDE_THEME[side].border,
                                SIDE_THEME[side].bg,
                                SIDE_THEME[side].text
                              )
                            : "border-mirai-border text-mirai-text"
                        )}
                      >
                        {selected && (
                          <Check aria-hidden="true" className="size-4" />
                        )}
                        {reason.label}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div
              className={cn(
                "space-y-2 rounded-2xl border-l-4 p-6",
                SIDE_THEME[oppositeSide(side)].border,
                SIDE_THEME[oppositeSide(side)].bg
              )}
            >
              <p className="text-sm font-bold text-mirai-text">
                このあとの相手は、
                {topic.sides[oppositeSide(side)].counterpartName}です。
              </p>
              <p className="text-sm leading-7 text-mirai-text-secondary">
                あなたと反対の側の声を紹介しますが、立場を変えるよう求めることはありません。
              </p>
            </div>

            {error && (
              <p role="alert" className="text-sm font-bold text-destructive">
                {error}
              </p>
            )}
            <Button
              type="button"
              disabled={busy}
              onClick={() => onSubmit(stance, reasonIds)}
              className="h-14 w-full text-base"
            >
              {busy ? "準備しています…" : "この立場で話しはじめる"}
              {!busy && <ArrowRight aria-hidden="true" className="size-4" />}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
