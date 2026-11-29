"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "../shared/api-types";
import { MAX_CARD_FIELD_LENGTH } from "../shared/schemas";
import { sideOfStance } from "../shared/side";
import {
  type DialogueCard,
  type DialogueTopic,
  STANCES,
  type Stance,
} from "../shared/types";
import { CARD_FIELD_ORDER, cardFieldLabels } from "./card-fields";
import { SIDE_THEME } from "./side-theme";

/** 最後の1枚の下書き。AIがまとめた文を、自分の言葉に直して保存する。 */
export function DialogueCardEditor({
  topic,
  session,
  card,
  limitReached,
  busy,
  error,
  onFinish,
  onBack,
}: {
  topic: DialogueTopic;
  session: SessionPayload;
  card: DialogueCard;
  limitReached: boolean;
  busy: boolean;
  error: string | null;
  onFinish: (card: DialogueCard, stanceAfter: Stance | null) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<DialogueCard>(card);
  const [stanceAfter, setStanceAfter] = useState<Stance | null>(null);
  const baseId = useId();
  const labels = cardFieldLabels(session.bridge?.bridgeChoice === "no_bridge");
  const filled = draft.proposal.trim() || draft.understood.trim();

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-2xl space-y-12 px-6 pb-24 pt-12">
        <header className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-bold text-dialogue-bridge">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-dialogue-bridge"
            />
            まとめ役
          </p>
          <h1 className="text-2xl font-bold leading-snug text-mirai-text">
            あなたの1枚に、まとめました。
          </h1>
          <p className="text-base leading-8 text-mirai-text">
            会話であなたが話したことから、AIが下書きを作りました。言っていないことが入っていたら消し、自分の言葉に直してください。
          </p>
        </header>

        <div className="space-y-8 rounded-2xl border-2 border-dialogue-bridge bg-dialogue-bridge-bg p-6">
          {CARD_FIELD_ORDER.map((key) => (
            <div key={key} className="space-y-2">
              <label
                htmlFor={`${baseId}-${key}`}
                className="block text-sm font-bold text-mirai-text"
              >
                {labels[key]}
              </label>
              <Textarea
                id={`${baseId}-${key}`}
                value={draft[key]}
                maxLength={MAX_CARD_FIELD_LENGTH}
                onChange={(event) =>
                  setDraft({ ...draft, [key]: event.target.value })
                }
                rows={3}
                placeholder={
                  key === "understood"
                    ? "無ければ、空のままで構いません"
                    : undefined
                }
                className="min-h-24 rounded-lg border-mirai-border bg-white p-4 text-base leading-7"
              />
            </div>
          ))}
        </div>

        <fieldset className="space-y-4">
          <legend className="text-base font-bold text-mirai-text">
            話してみて、いまの考えに近いのは？
          </legend>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            答えなくても保存できます。話す前は「
            {topic.stanceLabels[session.stance]}」でした。
          </p>
          <ul className="flex flex-wrap gap-2">
            {STANCES.map((option) => {
              const selected = stanceAfter === option;
              const theme = SIDE_THEME[sideOfStance(option)];
              return (
                <li key={option}>
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={selected}
                    onClick={() => setStanceAfter(selected ? null : option)}
                    className={cn(
                      "h-auto min-h-12 rounded-full border px-4 py-2 text-sm",
                      selected
                        ? cn(theme.border, theme.bg, theme.text)
                        : "border-mirai-border text-mirai-text"
                    )}
                  >
                    {selected && (
                      <Check aria-hidden="true" className="size-4" />
                    )}
                    {topic.stanceLabels[option]}
                  </Button>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="space-y-4">
          {error && (
            <p role="alert" className="text-sm font-bold text-destructive">
              {error}
            </p>
          )}
          <Button
            type="button"
            disabled={busy || !filled}
            onClick={() => onFinish(draft, stanceAfter)}
            className="h-14 w-full text-base"
          >
            {busy ? "保存しています…" : "この内容で保存して終える"}
          </Button>
          {limitReached ? (
            <p className="text-sm leading-7 text-mirai-text-secondary">
              AIによる下書きの作り直しは、ここまでです。上の欄は自由に書き直せます。
            </p>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onBack}
              className="w-full text-mirai-text-secondary"
            >
              歩み寄りの案を選び直す
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
