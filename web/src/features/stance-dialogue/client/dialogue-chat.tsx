"use client";

import { ArrowRight, RotateCcw, ShieldAlert } from "lucide-react";
import {
  Conversation,
  ConversationContent,
} from "@/components/ai-elements/conversation";
import { useActiveInterviewLayout } from "@/components/layouts/interview-layout-context";
import { Button } from "@/components/ui/button";
import { InterviewChatInput } from "@/features/interview-session/client/components/interview-chat-input";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "../shared/api-types";
import { progressStep } from "../shared/dialogue-state";
import { oppositeSide, sideOfStance } from "../shared/side";
import type { DialogueMessage, DialogueTopic } from "../shared/types";
import { DialogueSteps } from "./dialogue-steps";
import { MaterialSources } from "./material-sources";
import { SIDE_THEME } from "./side-theme";

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-4">
      {text.split(/\n{2,}/).map((paragraph) => (
        <p key={paragraph} className="whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function CounterpartBubble({
  topic,
  message,
  name,
  theme,
}: {
  topic: DialogueTopic;
  message: DialogueMessage;
  name: string;
  theme: (typeof SIDE_THEME)[keyof typeof SIDE_THEME];
}) {
  if (message.phase === "pause")
    return (
      <div className="flex gap-2 rounded-2xl border border-mirai-border bg-mirai-surface-gray p-4 text-sm leading-7 text-mirai-text">
        <ShieldAlert aria-hidden="true" className="mt-1 size-4 shrink-0" />
        <Paragraphs text={message.content} />
      </div>
    );
  return (
    <div className="max-w-[88%] space-y-2">
      <p
        className={cn("flex items-center gap-2 text-xs font-bold", theme.text)}
      >
        <span
          aria-hidden="true"
          className={cn("size-2 rounded-full", theme.dot)}
        />
        {name}
      </p>
      <div
        className={cn(
          "rounded-2xl rounded-tl-none border-l-4 p-4 text-[15px] leading-7 text-mirai-text",
          theme.border,
          theme.bg
        )}
      >
        <Paragraphs text={message.content} />
      </div>
      <MaterialSources topic={topic} ids={message.sourceIds} />
    </div>
  );
}

function UserBubble({ text, pending }: { text: string; pending?: boolean }) {
  return (
    <div
      className={cn(
        "ml-auto max-w-[88%] rounded-2xl rounded-tr-none bg-mirai-surface-grouped p-4 text-[15px] leading-7 text-mirai-text",
        pending && "opacity-60"
      )}
    >
      <Paragraphs text={text} />
    </div>
  );
}

/** 向こう側の声を預かるAIとの対話。 */
export function DialogueChat({
  topic,
  session,
  input,
  pendingText,
  busy,
  error,
  onInputChange,
  onSend,
  onAdvance,
  onContinue,
  onRestart,
}: {
  topic: DialogueTopic;
  session: SessionPayload;
  input: string;
  pendingText: string | null;
  busy: boolean;
  error: string | null;
  onInputChange: (value: string) => void;
  onSend: (content: string) => void;
  onAdvance: () => void;
  /** 相手のAIが役を降りたあと、歩み寄りの画面へ進む。 */
  onContinue: () => void;
  /** いまの対話をやめて、立場を選ぶところからやり直す。 */
  onRestart: () => void;
}) {
  useActiveInterviewLayout();
  const counterpartSide = oppositeSide(sideOfStance(session.stance));
  const theme = SIDE_THEME[counterpartSide];
  const name = topic.sides[counterpartSide].counterpartName;
  const { progress, messages } = session;
  const last = messages.at(-1);
  const quickReplies =
    !busy && !input && last?.role === "counterpart" ? last.quickReplies : [];
  const submit = (content: string) => {
    if (!content.trim() || busy) return;
    onSend(content);
  };
  const confirmRestart = () => {
    if (
      window.confirm("いまの対話をやめて、立場を選ぶところからやり直しますか？")
    )
      onRestart();
  };

  return (
    <div
      className="h-[calc(100dvh-var(--app-header-layout-offset))] bg-mirai-surface-light"
      data-testid="stance-dialogue-chat"
    >
      <h1 className="sr-only">
        {topic.title}：{name}との対話
      </h1>
      <div className="mx-auto flex h-full max-w-2xl flex-col bg-white min-[768px]:rounded-t-[32px]">
        <div className="space-y-2 border-b border-mirai-border px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <DialogueSteps current={progressStep(progress.stage)} />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={confirmRestart}
              className="shrink-0 text-xs text-mirai-text-muted"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              やり直す
            </Button>
          </div>
          <p className="text-xs leading-6 text-mirai-text-muted">
            相手は、記録に残る声を預かるAIで、実在の人ではありません。個人が分かることは書かないでください。
          </p>
        </div>
        <Conversation className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">
          <ConversationContent className="flex flex-col gap-6 px-6 py-6">
            {messages.map((message) =>
              message.role === "user" ? (
                <UserBubble key={message.id} text={message.content} />
              ) : (
                <CounterpartBubble
                  key={message.id}
                  topic={topic}
                  message={message}
                  name={name}
                  theme={theme}
                />
              )
            )}
            {pendingText && <UserBubble text={pendingText} pending />}
            {busy && (
              <p className="text-sm text-mirai-text-muted" aria-live="polite">
                考えています…
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm font-bold text-destructive">
                {error}
              </p>
            )}
            {quickReplies.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="答えの例">
                {quickReplies.map((reply) => (
                  <li key={reply}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => submit(reply)}
                      className="h-auto min-h-10 whitespace-normal border-mirai-border px-4 py-2 text-left text-sm font-medium"
                    >
                      {reply}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </ConversationContent>
        </Conversation>
        <div className="shrink-0 space-y-2 bg-white px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
          {progress.stage === "bridge" ? (
            <Button
              type="button"
              onClick={onContinue}
              className="h-14 w-full text-base"
            >
              歩み寄れる点を探す
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <InterviewChatInput
              input={input}
              onInputChange={onInputChange}
              onSubmit={(message) => submit(message.text ?? input)}
              placeholder={
                progress.stage === "mirror"
                  ? "向こう側の人が守りたいものは…"
                  : "あなたの考えを聞かせてください"
              }
              isResponding={busy}
              showHint={false}
            />
          )}
          {progress.canAdvance && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onAdvance}
              className="w-full text-primary-strong"
            >
              相手の気持ちを言葉にする段階へ進む
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
