import { randomUUID } from "node:crypto";
import { adminClient } from "@test-utils/utils";
import { afterEach, describe, expect, it } from "vitest";
import { type NewMessage, StaleTurnError } from "../shared/records";
import type { DialogueCard } from "../shared/types";
import { stanceDialogueRepository as repository } from "./repository";

// ほかのテストや実データと混ざらないよう、この実行だけの題材名を使う。
const TOPIC = `test-topic-${randomUUID()}`;

const card: DialogueCard = {
  startingPoint: "私は反対です。",
  understood: "",
  proposal: "見比べてから決めてほしいです。",
  openQuestion: "",
};

function start(userId: string, topicSlug = TOPIC) {
  return repository.createSession({
    topicSlug,
    userId,
    stance: "against",
    reasonIds: ["reason-a"],
    consentVersion: "test-v1",
  });
}

function row(overrides: Partial<NewMessage> = {}): NewMessage {
  return {
    turnIndex: 0,
    role: "counterpart",
    phase: "listen",
    content: "こんにちは",
    sourceIds: [],
    quickReplies: [],
    requestId: randomUUID(),
    ...overrides,
  };
}

async function sessionRow(sessionId: string) {
  const { data, error } = await adminClient
    .from("stance_dialogue_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

async function outcomeRow(sessionId: string) {
  const { data, error } = await adminClient
    .from("stance_dialogue_outcomes")
    .select("*")
    .eq("session_id", sessionId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

function saveDraft(sessionId: string, generationCount = 1) {
  return repository.saveOutcomeDraft({
    sessionId,
    bridgeChoice: "bridge",
    seedIds: ["seed-a"],
    note: "メモ",
    aiCard: card,
    generationCount,
  });
}

afterEach(async () => {
  // 発言とカードは、対話を消すと一緒に消える（ON DELETE CASCADE）。
  await adminClient
    .from("stance_dialogue_sessions")
    .delete()
    .like("topic_slug", `${TOPIC}%`);
});

describe("stanceDialogueRepository（実際のDB）", () => {
  describe("createSession と findActiveSession", () => {
    it("立場・理由・同意の版を保存し、進行中の対話として引ける", async () => {
      const userId = randomUUID();
      const session = await start(userId);

      expect(session).toMatchObject({
        stance: "against",
        reasonIds: ["reason-a"],
        completedAt: null,
      });
      expect(await repository.findActiveSession(TOPIC, userId)).toMatchObject({
        id: session.id,
      });
      const saved = await sessionRow(session.id);
      expect(saved.consent_version).toBe("test-v1");
      expect(saved.consented_at).not.toBeNull();
    });

    it("進行中の対話がある人は、同じ題材でもう1つ始められない", async () => {
      const userId = randomUUID();
      await start(userId);

      await expect(start(userId)).rejects.toBeInstanceOf(StaleTurnError);
      const { count } = await adminClient
        .from("stance_dialogue_sessions")
        .select("*", { count: "exact", head: true })
        .eq("topic_slug", TOPIC)
        .eq("user_id", userId);
      expect(count).toBe(1);
    });

    it("中断したあとは、新しく始められる", async () => {
      const userId = randomUUID();
      const first = await start(userId);
      await repository.abandonSession(first.id, userId);

      const second = await start(userId);
      expect(second.id).not.toBe(first.id);
      expect((await repository.findActiveSession(TOPIC, userId))?.id).toBe(
        second.id
      );
    });

    it("別の題材なら、同じ人が並行して始められる", async () => {
      const userId = randomUUID();
      await start(userId);
      await expect(start(userId, `${TOPIC}-other`)).resolves.toMatchObject({
        stance: "against",
      });
    });
  });

  describe("findSession", () => {
    it("本人と題材が合うときだけ返す。中断した対話は返さない", async () => {
      const userId = randomUUID();
      const session = await start(userId);

      expect(await repository.findSession(session.id, userId, TOPIC)).not.toBe(
        null
      );
      expect(
        await repository.findSession(session.id, randomUUID(), TOPIC)
      ).toBeNull();
      expect(
        await repository.findSession(session.id, userId, `${TOPIC}-other`)
      ).toBeNull();

      await repository.abandonSession(session.id, userId);
      expect(
        await repository.findSession(session.id, userId, TOPIC)
      ).toBeNull();
    });
  });

  describe("abandonSession", () => {
    it("ほかの人の対話は中断できない", async () => {
      const userId = randomUUID();
      const session = await start(userId);

      await repository.abandonSession(session.id, randomUUID());
      expect((await sessionRow(session.id)).abandoned_at).toBeNull();
    });
  });

  describe("insertMessages と findMessages", () => {
    it("1往復ぶんの発言をまとめて保存し、番の順に読み出す", async () => {
      const session = await start(randomUUID());
      const requestId = randomUUID();
      await repository.insertMessages(session.id, [row()]);
      await repository.insertMessages(session.id, [
        row({
          turnIndex: 1,
          role: "user",
          phase: "exchange",
          content: "空が心配です",
          requestId,
        }),
        row({
          turnIndex: 1,
          phase: "exchange",
          content: "こんな声があります",
          sourceIds: ["for-cap"],
          quickReplies: ["少し分かる"],
          requestId,
        }),
      ]);

      const messages = await repository.findMessages(session.id);
      expect(messages.map((message) => message.turnIndex)).toEqual([0, 1, 1]);
      expect(
        messages.find((message) => message.content === "こんな声があります")
      ).toMatchObject({
        role: "counterpart",
        phase: "exchange",
        sourceIds: ["for-cap"],
        quickReplies: ["少し分かる"],
      });
      expect(
        await repository.findMessagesByRequest(session.id, requestId)
      ).toHaveLength(2);
      expect(
        await repository.findMessagesByRequest(session.id, randomUUID())
      ).toEqual([]);
    });

    it("同じ番・同じ役の発言は2つ保存できず、1件も増えない", async () => {
      const session = await start(randomUUID());
      await repository.insertMessages(session.id, [row()]);

      await expect(
        repository.insertMessages(session.id, [
          row({ turnIndex: 1, role: "user", phase: "exchange" }),
          row({ content: "重なる発言" }),
        ])
      ).rejects.toBeInstanceOf(StaleTurnError);
      expect(await repository.findMessages(session.id)).toHaveLength(1);
    });
  });

  describe("saveOutcomeDraft と findOutcome", () => {
    it("下書きを保存し、作り直すと回数と中身が置きかわる", async () => {
      const session = await start(randomUUID());
      expect(await repository.findOutcome(session.id)).toBeNull();

      await saveDraft(session.id);
      await repository.saveOutcomeDraft({
        sessionId: session.id,
        bridgeChoice: "no_bridge",
        seedIds: [],
        note: "",
        aiCard: { ...card, proposal: "いまは歩み寄れません。" },
        generationCount: 2,
      });

      expect(await repository.findOutcome(session.id)).toEqual({
        bridgeChoice: "no_bridge",
        seedIds: [],
        note: "",
        aiCard: { ...card, proposal: "いまは歩み寄れません。" },
        finalCard: null,
        generationCount: 2,
      });
    });
  });

  describe("completeSession", () => {
    it("最終版のカードと話したあとの立場を保存し、対話を完了にする", async () => {
      const userId = randomUUID();
      const session = await start(userId);
      await saveDraft(session.id);
      const finalCard = {
        ...card,
        understood: "暮らしを続けたい気持ちは分かります。",
      };

      const completed = await repository.completeSession({
        sessionId: session.id,
        userId,
        finalCard,
        stanceAfter: "lean_against",
      });

      expect(completed).toBe(true);
      expect((await sessionRow(session.id)).completed_at).not.toBeNull();
      const outcome = await outcomeRow(session.id);
      expect(outcome.final_card).toEqual(finalCard);
      expect(outcome.stance_after).toBe("lean_against");
      // 完了した対話は、進行中としては引けない。
      expect(await repository.findActiveSession(TOPIC, userId)).toBeNull();
      expect(
        (await repository.findSession(session.id, userId, TOPIC))?.completedAt
      ).not.toBeNull();
    });

    it("2回目の完了は false を返す", async () => {
      const userId = randomUUID();
      const session = await start(userId);
      await saveDraft(session.id);
      const params = {
        sessionId: session.id,
        userId,
        finalCard: card,
        stanceAfter: null,
      };

      expect(await repository.completeSession(params)).toBe(true);
      expect(await repository.completeSession(params)).toBe(false);
    });

    it("ほかの人は完了にできない", async () => {
      const session = await start(randomUUID());
      await saveDraft(session.id);

      const completed = await repository.completeSession({
        sessionId: session.id,
        userId: randomUUID(),
        finalCard: card,
        stanceAfter: null,
      });

      expect(completed).toBe(false);
      expect((await sessionRow(session.id)).completed_at).toBeNull();
      expect((await outcomeRow(session.id)).final_card).toBeNull();
    });
  });
});
