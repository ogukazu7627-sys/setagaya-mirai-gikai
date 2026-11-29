"use client";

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
import { CardFieldMark, CardSheet } from "./card-sheet";
import { ChoiceChip } from "./choice-chip";
import {
  BridgeHeader,
  DialogueShell,
  ErrorNote,
  SOFT_TEXTAREA,
  SoftCard,
} from "./dialogue-ui";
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
  const userSide = sideOfStance(session.stance);

  return (
    <DialogueShell>
      <BridgeHeader chip="まとめ役" title="あなたの1枚に、まとめました。">
        <p className="text-base leading-8 text-mirai-text">
          AIが作った下書きです。言っていないことが入っていたら消し、自分の言葉に直してください。
        </p>
      </BridgeHeader>

      <CardSheet title={topic.title}>
        {CARD_FIELD_ORDER.map((key) => (
          <div key={key} className="space-y-2">
            <label
              htmlFor={`${baseId}-${key}`}
              className="flex items-center gap-2 text-sm font-bold text-mirai-text"
            >
              <CardFieldMark field={key} userSide={userSide} />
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
              className={cn("min-h-24", SOFT_TEXTAREA)}
            />
          </div>
        ))}
      </CardSheet>

      <SoftCard>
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
              return (
                <li key={option}>
                  <ChoiceChip
                    selected={selected}
                    theme={SIDE_THEME[sideOfStance(option)]}
                    onClick={() => setStanceAfter(selected ? null : option)}
                  >
                    {topic.stanceLabels[option]}
                  </ChoiceChip>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </SoftCard>

      <div className="space-y-4">
        <ErrorNote message={error} />
        <Button
          type="button"
          disabled={busy || !filled}
          onClick={() => onFinish(draft, stanceAfter)}
          className="h-14 w-full text-base"
        >
          {busy ? "保存しています…" : "この内容で保存して終える"}
        </Button>
        {limitReached ? (
          <p className="px-2 text-sm leading-7 text-mirai-text-secondary">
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
    </DialogueShell>
  );
}
