"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Conversation,
  ConversationContent,
} from "@/components/ai-elements/conversation";
import { useActiveInterviewLayout } from "@/components/layouts/interview-layout-context";
import { Button } from "@/components/ui/button";
import { InterviewChatInput } from "@/features/interview-session/client/components/interview-chat-input";
import { ErrorNote } from "@/features/stance-dialogue/client/dialogue-ui";
import { currentStatus } from "../shared/status";
import type { DocumentChatTopic } from "../shared/types";
import { AboutSheet } from "./about-sheet";
import { AnswerBubble, Thinking, UserBubble } from "./chat-messages";
import { Guide } from "./guide";
import { type ChatActor, useDocumentChat } from "./use-document-chat";
import { Welcome } from "./welcome";

/** 答えのあとに出す、まだ聞いていない質問の例の数。 */
const FOLLOW_UP_COUNT = 3;

/**
 * 資料チャットの1ページ。
 * 上に何のAIかの見出し、まん中に会話、下に入力欄。会話が無いあいだは、入口の案内を出す。
 */
export function DocumentChatPage({
  topic,
  apiPath,
  actor,
}: {
  topic: DocumentChatTopic;
  apiPath: string;
  /** 省くと、Supabase の匿名の利用者を使う。 */
  actor?: ChatActor;
}) {
  useActiveInterviewLayout();
  const chat = useDocumentChat(topic.slug, apiPath, actor);
  const { items, busy } = chat;
  // 期限つきの項目は、ブラウザで開いたときの日付で出すかどうかを決める
  // （サーバーで描いたときと日付がずれて、画面が食いちがわないように）。
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const status = now
    ? currentStatus(topic.status, now)
    : topic.status.filter((item) => !item.until);
  const asked = new Set(
    items.flatMap((item) => (item.role === "user" ? [item.text] : []))
  );
  const followUps =
    !busy && !chat.input && items.at(-1)?.role === "assistant"
      ? topic.suggestions
          .filter((suggestion) => !asked.has(suggestion))
          .slice(0, FOLLOW_UP_COUNT)
      : [];
  const confirmReset = () => {
    if (window.confirm("いまの会話を消して、はじめからにしますか？"))
      chat.reset();
  };

  return (
    <div
      className="h-[calc(100dvh-var(--app-header-layout-offset))] bg-dialogue-sky"
      data-testid="document-chat"
    >
      <div className="mx-auto flex h-full max-w-xl flex-col">
        <div className="flex shrink-0 items-center gap-2 px-4 py-4">
          <Guide size={48} className="ring-4 ring-white" />
          <div className="min-w-0 flex-1 pl-2">
            <p className="truncate text-[15px] font-bold leading-6 text-primary-strong">
              区の資料にきくAI
            </p>
            <p className="truncate text-xs leading-6 text-mirai-text-secondary">
              {topic.subject}
            </p>
          </div>
          <AboutSheet topic={topic} />
          {items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={confirmReset}
              aria-label="はじめからにする"
              title="はじめからにする"
              className="size-10 shrink-0 bg-white text-mirai-text-secondary hover:bg-white hover:text-mirai-text-secondary"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col rounded-t-[32px] bg-white shadow-lg shadow-primary-strong/10">
          {items.length === 0 && !busy ? (
            // 入口の案内は、上から読めるようにふつうの枠に出す（会話の枠は、いちばん下へ自動で送るため）。
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-6">
              <Welcome
                topic={topic}
                status={status}
                disabled={busy}
                onAsk={chat.send}
              />
              <ErrorNote
                message={chat.error}
                className="bg-mirai-surface-gray"
              />
            </div>
          ) : (
            <Conversation className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">
              <ConversationContent className="flex flex-col gap-6 px-4 py-6">
                <h1 className="sr-only">{topic.title}を、区の資料にきく</h1>
                {items.map((item) =>
                  item.role === "user" ? (
                    <UserBubble key={item.id} text={item.text} />
                  ) : (
                    <AnswerBubble
                      key={item.id}
                      topic={topic}
                      answer={item.answer}
                    />
                  )
                )}
                {busy && <Thinking />}
                <ErrorNote
                  message={chat.error}
                  className="bg-mirai-surface-gray"
                />
                {followUps.length > 0 && (
                  <ul
                    className="flex flex-wrap justify-end gap-2"
                    aria-label="ほかの質問の例"
                  >
                    {followUps.map((suggestion) => (
                      <li key={suggestion}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => chat.send(suggestion)}
                          className="h-auto min-h-10 whitespace-normal bg-white px-4 py-2 text-left text-sm font-bold text-primary-strong ring-2 ring-dialogue-me-bg hover:bg-dialogue-me-bg hover:text-primary-strong"
                        >
                          {suggestion}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </ConversationContent>
            </Conversation>
          )}
          <div className="shrink-0 space-y-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
            <InterviewChatInput
              input={chat.input}
              onInputChange={chat.setInput}
              onSubmit={(message) => chat.send(message.text ?? chat.input)}
              placeholder="区の資料に書いてあることを聞く"
              isResponding={busy}
              showHint={false}
            />
            <p className="px-2 text-xs leading-6 text-mirai-text-muted">
              AIの答えは、まちがうことがあります。根拠の資料で確かめてください。個人が分かることは書かないでください。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
