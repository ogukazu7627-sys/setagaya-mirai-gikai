"use client";

import { ArrowRight, Heart, RotateCcw, ShieldAlert } from "lucide-react";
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
import type { DialogueMessage, DialogueTopic, Side } from "../shared/types";
import { Buddy } from "./buddy";
import { DialogueSteps } from "./dialogue-steps";
import { ErrorNote, SOFT_SHADOW } from "./dialogue-ui";
import { MaterialSources } from "./material-sources";
import { SIDE_THEME } from "./side-theme";

/** 3つの点を、少しずつずらして動かす。 */
const TYPING_DELAYS = [
  "[animation-delay:0ms]",
  "[animation-delay:150ms]",
  "[animation-delay:300ms]",
] as const;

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
  side,
}: {
  topic: DialogueTopic;
  message: DialogueMessage;
  side: Side;
}) {
  if (message.phase === "pause")
    return (
      <div className="flex animate-dialogue-pop gap-4 rounded-3xl bg-mirai-surface-gray p-4 text-sm leading-7 text-mirai-text">
        <ShieldAlert
          aria-hidden="true"
          className="mt-1 size-6 shrink-0 text-mirai-text-secondary"
        />
        <Paragraphs text={message.content} />
      </div>
    );
  return (
    <div className="flex animate-dialogue-pop items-start gap-2">
      <Buddy who={side} size={40} />
      <div className="min-w-0 flex-1 space-y-2">
        <div
          className={cn(
            "w-fit max-w-full rounded-3xl rounded-tl-lg p-4 text-[15px] leading-7 text-mirai-text",
            SIDE_THEME[side].bg
          )}
        >
          <span className="sr-only">相手：</span>
          <Paragraphs text={message.content} />
        </div>
        <MaterialSources topic={topic} ids={message.sourceIds} />
      </div>
    </div>
  );
}

function UserBubble({ text, pending }: { text: string; pending?: boolean }) {
  return (
    <div
      className={cn(
        "ml-auto w-fit max-w-[80%] animate-dialogue-pop rounded-3xl rounded-tr-lg bg-dialogue-me-bg p-4 text-[15px] leading-7 text-mirai-text",
        pending && "opacity-60"
      )}
    >
      <span className="sr-only">あなた：</span>
      <Paragraphs text={text} />
    </div>
  );
}

/** 相手が返事を考えているあいだの、3つの点。 */
function Thinking({ side }: { side: Side }) {
  const theme = SIDE_THEME[side];
  return (
    <div className="flex items-center gap-2">
      <Buddy who={side} size={40} />
      <div
        className={cn(
          "flex items-center gap-2 rounded-3xl rounded-tl-lg p-4",
          theme.bg
        )}
      >
        {TYPING_DELAYS.map((delay) => (
          <span
            key={delay}
            aria-hidden="true"
            className={cn(
              "size-2 animate-dialogue-typing rounded-full",
              theme.dot,
              delay
            )}
          />
        ))}
        <span className="sr-only" aria-live="polite">
          考えています…
        </span>
      </div>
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
      className="h-[calc(100dvh-var(--app-header-layout-offset))] bg-dialogue-sky"
      data-testid="stance-dialogue-chat"
    >
      <h1 className="sr-only">
        {topic.title}：{name}との対話
      </h1>
      <div className="mx-auto flex h-full max-w-xl flex-col">
        <div className="shrink-0 space-y-4 px-4 pb-4 pt-4">
          <div className="flex items-center gap-4">
            <Buddy
              who={counterpartSide}
              size={48}
              className="ring-4 ring-white"
            />
            <div className="min-w-0 flex-1">
              <p className={cn("text-base font-bold leading-6", theme.text)}>
                {name}
              </p>
              <p className="text-xs leading-6 text-mirai-text-secondary">
                実在の人ではありません
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={confirmRestart}
              aria-label="やり直す"
              title="やり直す"
              className="size-10 shrink-0 bg-white text-mirai-text-secondary hover:bg-white hover:text-mirai-text-secondary"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <DialogueSteps current={progressStep(progress.stage)} />
        </div>
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col rounded-t-[32px] bg-white",
            SOFT_SHADOW
          )}
        >
          <Conversation className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">
            <ConversationContent className="flex flex-col gap-6 px-4 py-6">
              {messages.map((message) =>
                message.role === "user" ? (
                  <UserBubble key={message.id} text={message.content} />
                ) : (
                  <CounterpartBubble
                    key={message.id}
                    topic={topic}
                    message={message}
                    side={counterpartSide}
                  />
                )
              )}
              {pendingText && <UserBubble text={pendingText} pending />}
              {busy && <Thinking side={counterpartSide} />}
              <ErrorNote message={error} className="bg-mirai-surface-gray" />
              {quickReplies.length > 0 && (
                <ul
                  className="flex flex-wrap justify-end gap-2"
                  aria-label="答えの例"
                >
                  {quickReplies.map((reply) => (
                    <li key={reply}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => submit(reply)}
                        className="h-auto min-h-10 whitespace-normal bg-white px-4 py-2 text-left text-sm font-bold text-primary-strong ring-2 ring-dialogue-me-bg hover:bg-dialogue-me-bg hover:text-primary-strong"
                      >
                        {reply}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </ConversationContent>
          </Conversation>
          <div className="shrink-0 space-y-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
            {progress.canAdvance && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={onAdvance}
                className="h-10 w-full bg-dialogue-bridge-bg text-dialogue-bridge hover:bg-dialogue-bridge-bg hover:text-dialogue-bridge hover:opacity-80"
              >
                <Heart aria-hidden="true" className="size-4" />
                相手の気持ちを言葉にする段階へ進む
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            )}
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
              <>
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
                <p className="px-2 text-xs leading-6 text-mirai-text-muted">
                  名前や住所など、個人が分かることは書かないでください。
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
