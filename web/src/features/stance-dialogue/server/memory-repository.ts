import "server-only";

import {
  type NewMessage,
  type OutcomeRecord,
  type SessionRecord,
  StaleTurnError,
  type StanceDialogueRepository,
} from "../shared/records";
import type { DialogueMessage, Stance } from "../shared/types";

type StoredSession = SessionRecord & {
  userId: string;
  topicSlug: string;
  abandoned: boolean;
  consentVersion: string;
};

/**
 * Supabase の代わりに、メモリの中だけで動く保存先。
 * ルートのテストと、開発用の見本ページ（AIもDBも使わずに流れを確かめる）で使う。本番では使わない。
 */
export function createMemoryRepository() {
  const sessions: StoredSession[] = [];
  const messages = new Map<
    string,
    (DialogueMessage & { requestId: string })[]
  >();
  const outcomes = new Map<string, OutcomeRecord>();
  const stancesAfter = new Map<string, Stance | null>();
  let nextId = 0;
  const uuid = () =>
    `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`;

  const repository: StanceDialogueRepository = {
    async findActiveSession(topicSlug, userId) {
      return (
        sessions.find(
          (session) =>
            session.topicSlug === topicSlug &&
            session.userId === userId &&
            !session.completedAt &&
            !session.abandoned
        ) ?? null
      );
    },
    async findSession(sessionId, userId, topicSlug) {
      return (
        sessions.find(
          (session) =>
            session.id === sessionId &&
            session.userId === userId &&
            session.topicSlug === topicSlug &&
            !session.abandoned
        ) ?? null
      );
    },
    async createSession(params) {
      if (await repository.findActiveSession(params.topicSlug, params.userId))
        throw new StaleTurnError();
      const session: StoredSession = {
        id: uuid(),
        stance: params.stance,
        reasonIds: params.reasonIds,
        completedAt: null,
        userId: params.userId,
        topicSlug: params.topicSlug,
        abandoned: false,
        consentVersion: params.consentVersion,
      };
      sessions.push(session);
      return session;
    },
    async abandonSession(sessionId, userId) {
      const session = sessions.find(
        (item) =>
          item.id === sessionId && item.userId === userId && !item.completedAt
      );
      if (session) session.abandoned = true;
    },
    async findMessages(sessionId) {
      return messages.get(sessionId) ?? [];
    },
    async findMessagesByRequest(sessionId, requestId) {
      return (messages.get(sessionId) ?? []).filter(
        (message) => message.requestId === requestId
      );
    },
    async insertMessages(sessionId, rows: NewMessage[]) {
      const stored = messages.get(sessionId) ?? [];
      if (
        rows.some((row) =>
          stored.some(
            (message) =>
              message.turnIndex === row.turnIndex && message.role === row.role
          )
        )
      )
        throw new StaleTurnError();
      messages.set(sessionId, [
        ...stored,
        ...rows.map((row) => ({ ...row, id: uuid() })),
      ]);
    },
    async findOutcome(sessionId) {
      return outcomes.get(sessionId) ?? null;
    },
    async saveOutcomeDraft(params) {
      outcomes.set(params.sessionId, {
        bridgeChoice: params.bridgeChoice,
        seedIds: params.seedIds,
        note: params.note,
        aiCard: params.aiCard,
        finalCard: outcomes.get(params.sessionId)?.finalCard ?? null,
        generationCount: params.generationCount,
      });
    },
    async completeSession(params) {
      const session = sessions.find(
        (item) =>
          item.id === params.sessionId &&
          item.userId === params.userId &&
          !item.completedAt &&
          !item.abandoned
      );
      const outcome = outcomes.get(params.sessionId);
      if (!session || !outcome) return false;
      session.completedAt = new Date().toISOString();
      outcome.finalCard = params.finalCard;
      stancesAfter.set(params.sessionId, params.stanceAfter);
      return true;
    },
  };
  return { repository, sessions, messages, outcomes, stancesAfter, uuid };
}
