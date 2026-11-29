"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ensurePublicCommentActor } from "@/features/public-comment/shared/client/ensure-public-comment-actor";
import { askResponseSchema, MAX_QUESTION_LENGTH } from "../shared/schemas";
import {
  type ChatItem,
  parseStoredChat,
  type StoredChat,
  toHistory,
} from "../shared/stored-chat";

/** 利用者の印の作り方。見本ページとテストでは、Supabase を使わないものに差しかえる。 */
export type ChatActor = {
  /** 利用者の印が無ければ、匿名の利用者を作る。 */
  ensure: () => Promise<unknown>;
};

const DEFAULT_ACTOR: ChatActor = { ensure: ensurePublicCommentActor };

const GENERIC_ERROR =
  "うまくいきませんでした。時間をおいて、もう一度お試しください。";

/** 利用者にそのまま見せてよい文面を持つエラー。 */
class ChatRequestError extends Error {}

function storageKey(slug: string) {
  return `document-chat:${slug}:v1`;
}

function readStored(slug: string) {
  try {
    return parseStoredChat(window.sessionStorage.getItem(storageKey(slug)));
  } catch {
    return null;
  }
}

function writeStored(slug: string, stored: StoredChat) {
  try {
    window.sessionStorage.setItem(storageKey(slug), JSON.stringify(stored));
  } catch {
    // 保存できなくても（容量や設定のため）、会話はそのまま続けられる。
  }
}

/**
 * 資料チャットの画面の状態と、API とのやりとり。
 * 会話はサーバーに保存しない。このタブの中（sessionStorage）にだけ残し、タブを閉じると消える。
 * 匿名の利用者は、最初の質問を送るときに初めて作る（ページを開いただけでは作らない）。
 */
export function useDocumentChat(
  slug: string,
  apiPath: string,
  actor: ChatActor = DEFAULT_ACTOR
) {
  // sessionId が入るまでは、まだこのタブの会話を読みこんでいない。
  const [session, setSession] = useState<StoredChat | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const items = session?.items ?? [];

  useEffect(() => {
    setSession(
      readStored(slug) ?? { sessionId: crypto.randomUUID(), items: [] }
    );
  }, [slug]);

  // 読みこんだあとの会話だけを残す（読みこむ前の空の状態で、上書きしない）。
  useEffect(() => {
    if (session) writeStored(slug, session);
  }, [slug, session]);

  const updateItems = useCallback(
    (update: (current: ChatItem[]) => ChatItem[]) =>
      setSession((current) =>
        current ? { ...current, items: update(current.items) } : current
      ),
    []
  );

  const send = useCallback(
    async (raw: string) => {
      const question = raw.trim();
      if (!question || sending.current || !session) return;
      if (question.length > MAX_QUESTION_LENGTH) {
        setError(`質問は${MAX_QUESTION_LENGTH}字までで書いてください。`);
        return;
      }
      sending.current = true;
      setBusy(true);
      setError(null);
      const userItem: ChatItem = {
        id: crypto.randomUUID(),
        role: "user",
        text: question,
      };
      updateItems((current) => [...current, userItem]);
      setInput("");
      try {
        await actor.ensure();
        const response = await fetch(apiPath, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: session.sessionId,
            question,
            history: toHistory(session.items),
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok)
          throw new ChatRequestError(
            typeof data?.error === "string" ? data.error : GENERIC_ERROR
          );
        const { answer } = askResponseSchema.parse(data);
        updateItems((current) => [
          ...current,
          { id: crypto.randomUUID(), role: "assistant", answer },
        ]);
      } catch (caught) {
        // 送れなかった質問は、会話から外して入力欄に戻す。
        updateItems((current) =>
          current.filter((item) => item.id !== userItem.id)
        );
        setInput(question);
        setError(
          caught instanceof ChatRequestError ? caught.message : GENERIC_ERROR
        );
      } finally {
        sending.current = false;
        setBusy(false);
      }
    },
    [actor, apiPath, session, updateItems]
  );

  const reset = useCallback(() => {
    setSession({ sessionId: crypto.randomUUID(), items: [] });
    setInput("");
    setError(null);
  }, []);

  return { items, input, setInput, busy, error, send, reset };
}
