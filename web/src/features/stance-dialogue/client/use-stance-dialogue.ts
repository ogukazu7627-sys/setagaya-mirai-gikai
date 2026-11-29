"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ensurePublicCommentActor } from "@/features/public-comment/shared/client/ensure-public-comment-actor";
import type {
  BridgeSelection,
  CardResponse,
  SessionPayload,
  SessionResponse,
  TurnResponse,
} from "../shared/api-types";
import { STANCE_DIALOGUE_CONSENT_VERSION } from "../shared/consent";
import {
  type DialogueAction,
  MAX_USER_MESSAGE_LENGTH,
} from "../shared/dialogue-state";
import type { DialogueCard, Stance } from "../shared/types";
import { hasExistingActor } from "./has-existing-actor";

export type DialogueView =
  | "loading"
  | "intro"
  | "stance"
  | "chat"
  | "bridge"
  | "card"
  | "done";

const GENERIC_ERROR =
  "うまくいきませんでした。時間をおいて、もう一度お試しください。";

/** 利用者にそのまま見せてよい文面を持つエラー。 */
class DialogueError extends Error {}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new DialogueError(
      typeof data.error === "string" ? data.error : GENERIC_ERROR
    );
  return data as T;
}

/**
 * 保存された状態から、どの画面を出すかを決める。
 * 相手のAIが役を降りた直後は、その最後の言葉を読めるよう、会話の画面に残す。
 * 歩み寄りの画面へは、利用者がボタンを押して進む。
 */
function viewOf(session: SessionPayload): DialogueView {
  return session.bridge ? "card" : "chat";
}

/** 利用者の印の確かめ方。見本ページとテストでは、Supabase を使わないものに差しかえる。 */
export type DialogueActor = {
  /** この端末に、すでに利用者（匿名を含む）の印があるか。 */
  exists: () => Promise<boolean>;
  /** 利用者の印が無ければ、匿名の利用者を作る。 */
  ensure: () => Promise<unknown>;
};

const DEFAULT_ACTOR: DialogueActor = {
  exists: hasExistingActor,
  ensure: ensurePublicCommentActor,
};

/**
 * 対話の画面の状態と、API とのやりとり。
 * 匿名の利用者は、対話を始めるときに初めて作る（ページを開いただけでは作らない）。
 */
export function useStanceDialogue(
  apiBasePath: string,
  actor: DialogueActor = DEFAULT_ACTOR
) {
  const [view, setView] = useState<DialogueView>("loading");
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [card, setCard] = useState<DialogueCard | null>(null);
  const [input, setInputText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const sending = useRef(false);
  // このページを開いてから、入口の確認を済ませたか。
  // 前の版の文面に同意した対話を再開してやり直すとき、いまの文面を読まずに始めないようにする。
  const passedIntro = useRef(false);

  const applySession = useCallback((next: SessionPayload) => {
    setSession(next);
    setCard(next.bridge?.card ?? null);
    setView(viewOf(next));
  }, []);

  const resume = useCallback(
    async () =>
      (
        await postJson<SessionResponse>(`${apiBasePath}/session`, {
          action: "resume",
        })
      ).session,
    [apiBasePath]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const existing = (await actor.exists()) ? await resume() : null;
        if (cancelled) return;
        if (existing) applySession(existing);
        else setView("intro");
      } catch {
        if (cancelled) return;
        // 進行中の対話があるかもしれないので、黙って最初からにはしない。
        setError(
          "続きを読みこめませんでした。ページを再読み込みしてください。"
        );
        setView("intro");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [actor, applySession, resume]);

  /** 同時に2つの操作が走らないようにして、失敗したら文面を画面に出す。 */
  const runExclusive = useCallback(async (task: () => Promise<void>) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (caught) {
      // 通信の失敗などの内部の文面（英語）は、そのまま出さない。
      setError(
        caught instanceof DialogueError ? caught.message : GENERIC_ERROR
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, []);

  const goTo = useCallback((next: DialogueView) => {
    setError(null);
    setView(next);
  }, []);

  const start = useCallback(
    (stance: Stance, reasonIds: string[]) =>
      runExclusive(async () => {
        try {
          await actor.ensure();
        } catch (caught) {
          // 匿名の利用者を作れなかったときの文面は、利用者向けに書かれている。
          throw new DialogueError(
            caught instanceof Error ? caught.message : GENERIC_ERROR
          );
        }
        const data = await postJson<SessionResponse>(`${apiBasePath}/session`, {
          action: "start",
          consented: true,
          consentVersion: STANCE_DIALOGUE_CONSENT_VERSION,
          stance,
          reasonIds,
        });
        if (data.session) applySession(data.session);
      }),
    [actor, apiBasePath, applySession, runExclusive]
  );

  const sendTurn = useCallback(
    (action: DialogueAction, content: string) =>
      runExclusive(async () => {
        if (!session) return;
        const text = content.trim();
        if (action === "answer") {
          setPendingText(text);
          setInputText("");
        }
        try {
          applySession(
            await postJson<TurnResponse>(`${apiBasePath}/turn`, {
              sessionId: session.sessionId,
              requestId: crypto.randomUUID(),
              turn: session.progress.nextTurnIndex,
              action,
              content: text,
            })
          );
        } catch (caught) {
          // 返事が届かなかっただけで、保存は済んでいることがある。まず保存済みの状態を読み直す。
          const latest = await resume().catch(() => null);
          if (
            latest &&
            latest.progress.nextTurnIndex > session.progress.nextTurnIndex
          ) {
            applySession(latest);
            return;
          }
          // 送れなかった文は、書き直さなくて済むよう入力欄に戻す。
          if (action === "answer") setInputText(text);
          throw caught;
        } finally {
          setPendingText(null);
        }
      }),
    [apiBasePath, applySession, resume, runExclusive, session]
  );

  const buildCard = useCallback(
    (selection: BridgeSelection) =>
      runExclusive(async () => {
        if (!session) return;
        const { bridge } = await postJson<CardResponse>(`${apiBasePath}/card`, {
          sessionId: session.sessionId,
          ...selection,
        });
        // 作り直しを使い切ったあとは、いま選んだ内容は保存されない。画面には保存済みの内容を出す。
        applySession({ ...session, bridge });
      }),
    [apiBasePath, applySession, runExclusive, session]
  );

  const finish = useCallback(
    (finalCard: DialogueCard, stanceAfter: Stance | null) =>
      runExclusive(async () => {
        if (!session) return;
        await postJson(`${apiBasePath}/complete`, {
          sessionId: session.sessionId,
          card: finalCard,
          stanceAfter,
        });
        setCard(finalCard);
        setView("done");
      }),
    [apiBasePath, runExclusive, session]
  );

  const restart = useCallback(
    () =>
      runExclusive(async () => {
        // 完了した対話はそのまま残す。途中の対話は、中断の印をつけてから新しく始める。
        if (session && view !== "done")
          await postJson(`${apiBasePath}/session`, {
            action: "restart",
            sessionId: session.sessionId,
          });
        setSession(null);
        setCard(null);
        setInputText("");
        setView(passedIntro.current ? "stance" : "intro");
      }),
    [apiBasePath, runExclusive, session, view]
  );

  return {
    view,
    session,
    card,
    input,
    busy,
    error,
    pendingText,
    setInput: (value: string) =>
      setInputText(value.slice(0, MAX_USER_MESSAGE_LENGTH)),
    goToStance: () => {
      passedIntro.current = true;
      goTo("stance");
    },
    goToBridge: () => goTo("bridge"),
    start,
    send: (content: string) => sendTurn("answer", content),
    advance: () => sendTurn("advance", ""),
    buildCard,
    finish,
    restart,
  };
}
