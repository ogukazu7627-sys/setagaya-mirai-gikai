"use client";

import { useEffect } from "react";
import { sideOfStance } from "../shared/side";
import type { DialogueTopic } from "../shared/types";
import { Buddy } from "./buddy";
import { DialogueBridge } from "./dialogue-bridge";
import { DialogueCardDone } from "./dialogue-card-done";
import { DialogueCardEditor } from "./dialogue-card-editor";
import { DialogueChat } from "./dialogue-chat";
import { DialogueIntro } from "./dialogue-intro";
import { DialogueStanceStep } from "./dialogue-stance-step";
import { DialogueShell } from "./dialogue-ui";
import { type DialogueActor, useStanceDialogue } from "./use-stance-dialogue";

/**
 * 立場をこえる対話の1ページ。
 * 入口 → 立場を選ぶ → 向こう側のAIと話す → 歩み寄りを探す → 1枚のカード、の順に切りかえる。
 */
export function StanceDialoguePage({
  topic,
  apiBasePath,
  actor,
}: {
  topic: DialogueTopic;
  apiBasePath: string;
  /** 省くと、Supabase の匿名の利用者を使う。 */
  actor?: DialogueActor;
}) {
  const dialogue = useStanceDialogue(apiBasePath, actor);
  const { view, session, card } = dialogue;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 画面が切りかわったときだけ、先頭へ戻す
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  if (view === "loading")
    return (
      <DialogueShell>
        <div className="flex flex-col items-center gap-4 py-24">
          <Buddy who="bridge" size={64} className="animate-dialogue-float" />
          <p className="text-sm font-bold text-mirai-text-secondary">
            読みこんでいます…
          </p>
        </div>
      </DialogueShell>
    );
  if (view === "intro")
    return (
      <DialogueIntro
        topic={topic}
        error={dialogue.error}
        onStart={dialogue.goToStance}
      />
    );
  if (view === "stance" || !session)
    return (
      <DialogueStanceStep
        topic={topic}
        busy={dialogue.busy}
        error={dialogue.error}
        onSubmit={dialogue.start}
      />
    );
  if (view === "chat")
    return (
      <DialogueChat
        topic={topic}
        session={session}
        input={dialogue.input}
        pendingText={dialogue.pendingText}
        busy={dialogue.busy}
        error={dialogue.error}
        onInputChange={dialogue.setInput}
        onSend={dialogue.send}
        onAdvance={dialogue.advance}
        onContinue={dialogue.goToBridge}
        onRestart={dialogue.restart}
      />
    );
  if (view === "bridge" || !card)
    return (
      <DialogueBridge
        topic={topic}
        session={session}
        busy={dialogue.busy}
        error={dialogue.error}
        onSubmit={dialogue.buildCard}
      />
    );
  if (view === "done")
    return (
      <DialogueCardDone
        topic={topic}
        card={card}
        bridgeChoice={session.bridge?.bridgeChoice ?? "bridge"}
        userSide={sideOfStance(session.stance)}
        busy={dialogue.busy}
        onRestart={dialogue.restart}
      />
    );
  return (
    <DialogueCardEditor
      // 下書きを作り直したら、入力欄も新しい下書きで始め直す。
      key={JSON.stringify(card)}
      topic={topic}
      session={session}
      card={card}
      limitReached={session.bridge?.limitReached ?? false}
      busy={dialogue.busy}
      error={dialogue.error}
      onFinish={dialogue.finish}
      onBack={dialogue.goToBridge}
    />
  );
}
