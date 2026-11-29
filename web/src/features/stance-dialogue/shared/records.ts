import type {
  BridgeChoice,
  DialogueCard,
  DialogueMessage,
  MessagePhase,
  MessageRole,
  Stance,
} from "./types";

/** 保存された対話の1件。 */
export type SessionRecord = {
  id: string;
  stance: Stance;
  reasonIds: string[];
  completedAt: string | null;
};

export type OutcomeRecord = {
  bridgeChoice: BridgeChoice;
  seedIds: string[];
  note: string;
  aiCard: DialogueCard;
  finalCard: DialogueCard | null;
  generationCount: number;
};

export type NewMessage = {
  turnIndex: number;
  role: MessageRole;
  phase: MessagePhase;
  content: string;
  sourceIds: string[];
  quickReplies: string[];
  requestId: string;
};

/** 同じ番の発言がすでに保存されていた（別の画面で会話が進んだ）ときに投げる。 */
export class StaleTurnError extends Error {
  constructor() {
    super("stance_dialogue_stale_turn");
    this.name = "StaleTurnError";
  }
}

/**
 * 保存先での失敗。何の操作が、どのエラーコードで落ちたかだけを持つ。
 * 会話の中身はログに出さないので、メッセージにも入れない。
 */
export class StanceDialogueStorageError extends Error {
  constructor(
    readonly operation: string,
    readonly code: string | null
  ) {
    super(`stance_dialogue_${operation}_failed`);
    this.name = "StanceDialogueStorageError";
  }
}

/**
 * 保存先への出入り口。ルートの処理はこの型だけを見るので、
 * テストでは Supabase を使わない実装に差しかえられる。
 */
export type StanceDialogueRepository = {
  findActiveSession(
    topicSlug: string,
    userId: string
  ): Promise<SessionRecord | null>;
  findSession(
    sessionId: string,
    userId: string,
    topicSlug: string
  ): Promise<SessionRecord | null>;
  /** 進行中の対話がすでにあれば StaleTurnError。 */
  createSession(params: {
    topicSlug: string;
    userId: string;
    stance: Stance;
    reasonIds: string[];
    consentVersion: string;
  }): Promise<SessionRecord>;
  abandonSession(sessionId: string, userId: string): Promise<void>;
  findMessages(sessionId: string): Promise<DialogueMessage[]>;
  findMessagesByRequest(
    sessionId: string,
    requestId: string
  ): Promise<DialogueMessage[]>;
  /** 同じ番の発言がすでにあれば StaleTurnError。 */
  insertMessages(sessionId: string, messages: NewMessage[]): Promise<void>;
  findOutcome(sessionId: string): Promise<OutcomeRecord | null>;
  saveOutcomeDraft(params: {
    sessionId: string;
    bridgeChoice: BridgeChoice;
    seedIds: string[];
    note: string;
    aiCard: DialogueCard;
    generationCount: number;
  }): Promise<void>;
  /** 完了にできたら true。すでに完了・中断していたら false。 */
  completeSession(params: {
    sessionId: string;
    userId: string;
    finalCard: DialogueCard;
    stanceAfter: Stance | null;
  }): Promise<boolean>;
};

/** 同じ番の中では、利用者の発言を先に並べる。 */
export function sortMessages(messages: readonly DialogueMessage[]) {
  return [...messages].sort(
    (a, b) =>
      a.turnIndex - b.turnIndex ||
      Number(a.role !== "user") - Number(b.role !== "user")
  );
}
