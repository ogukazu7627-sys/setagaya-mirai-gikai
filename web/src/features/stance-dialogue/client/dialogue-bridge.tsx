"use client";

import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { BridgeSelection, SessionPayload } from "../shared/api-types";
import { MAX_NOTE_LENGTH, MAX_SEEDS } from "../shared/schemas";
import { sideOfStance } from "../shared/side";
import { type BridgeChoice, type DialogueTopic, SIDES } from "../shared/types";
import { DialogueSteps } from "./dialogue-steps";
import { MaterialSources } from "./material-sources";
import { SIDE_THEME } from "./side-theme";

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
    <div className="bg-white">
      <div className="mx-auto max-w-2xl space-y-12 px-6 pb-24 pt-8">
        <DialogueSteps current={3} />
        <header className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-bold text-dialogue-bridge">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-dialogue-bridge"
            />
            まとめ役
          </p>
          <h1 className="text-2xl font-bold leading-snug text-mirai-text">
            歩み寄れる点は、ありそうですか。
          </h1>
          <p className="text-base leading-8 text-mirai-text">
            ここからは、どちらの側にも立たずに進めます。ふたつの側が守りたいものを並べたので、両方を少しずつ守れる進め方があるか、探してみてください。
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {SIDES.map((side) => (
            <div
              key={side}
              className={cn(
                "space-y-2 rounded-2xl border-l-4 p-6",
                SIDE_THEME[side].border,
                SIDE_THEME[side].bg
              )}
            >
              {side === userSide && (
                <p className="text-xs font-bold text-mirai-text-secondary">
                  あなたの出発点
                </p>
              )}
              <h2 className={cn("text-sm font-bold", SIDE_THEME[side].text)}>
                {topic.sides[side].label}する側が守りたいもの
              </h2>
              <p className="text-sm leading-7 text-mirai-text">
                {topic.sides[side].coreValue}
              </p>
            </div>
          ))}
        </section>

        {choice === "bridge" ? (
          <section className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-mirai-text">
                歩み寄りの種
              </h2>
              <p className="text-sm leading-7 text-mirai-text-secondary">
                議会や審議会、意見書で実際に出ている考え方です。「これなら」と思えるものを
                {MAX_SEEDS}つまで選べます。
              </p>
            </div>
            <ul className="space-y-4">
              {topic.seeds.map((seed) => {
                const selected = seedIds.includes(seed.id);
                return (
                  <li
                    key={seed.id}
                    className={cn(
                      "space-y-4 rounded-2xl border-2 p-6",
                      selected
                        ? "border-dialogue-bridge bg-dialogue-bridge-bg"
                        : "border-mirai-border bg-white"
                    )}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      aria-pressed={selected}
                      onClick={() => toggleSeed(seed.id)}
                      className="h-auto w-full items-start justify-start gap-4 whitespace-normal rounded-lg p-0 text-left hover:bg-transparent"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-1 flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                          selected
                            ? "border-dialogue-bridge bg-dialogue-bridge text-white"
                            : "border-mirai-border-light"
                        )}
                      >
                        {selected && <Check className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1 text-base font-bold leading-7 text-mirai-text">
                        {seed.title}
                      </span>
                    </Button>
                    <p className="text-sm leading-7 text-mirai-text">
                      {seed.detail}
                    </p>
                    <details
                      // 選んだ案は、それぞれに残るものと残る課題を読んでから進めるよう、開いておく。
                      open={selected || undefined}
                      className="group"
                    >
                      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-dialogue-bridge [&::-webkit-details-marker]:hidden">
                        それぞれの側に残るものと、残る課題
                        <ChevronDown
                          aria-hidden="true"
                          className="size-4 transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <div className="space-y-4 pt-4">
                        <dl className="space-y-4 text-sm leading-7">
                          <div>
                            <dt className="font-bold text-dialogue-for">
                              賛成する側に残るもの
                            </dt>
                            <dd className="text-mirai-text">{seed.keepsFor}</dd>
                          </div>
                          <div>
                            <dt className="font-bold text-dialogue-against">
                              反対する側に残るもの
                            </dt>
                            <dd className="text-mirai-text">
                              {seed.keepsAgainst}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-bold text-mirai-text-secondary">
                              それでも残る課題
                            </dt>
                            <dd className="text-mirai-text">
                              {seed.openIssue}
                            </dd>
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
              })}
            </ul>
          </section>
        ) : (
          <section className="space-y-2 rounded-2xl bg-mirai-surface-gray p-6">
            <h2 className="text-xl font-bold text-mirai-text">
              いまは歩み寄れない
            </h2>
            <p className="text-sm leading-7 text-mirai-text-secondary">
              それもひとつの答えです。無理に折衷案を作ることはしません。
            </p>
          </section>
        )}

        <section className="space-y-2">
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
            className="min-h-32 rounded-lg border-mirai-border bg-white p-4 text-base leading-7"
          />
        </section>

        <div className="space-y-4">
          {error && (
            <p role="alert" className="text-sm font-bold text-destructive">
              {error}
            </p>
          )}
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
      </div>
    </div>
  );
}
