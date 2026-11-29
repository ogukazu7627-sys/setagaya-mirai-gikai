import type { DialogueProgress } from "./dialogue-state";
import type {
  BridgeChoice,
  DialogueCard,
  DialogueMessage,
  Stance,
} from "./types";

/** API が返す、対話1件のいまの状態。 */
export type SessionPayload = {
  sessionId: string;
  stance: Stance;
  reasonIds: string[];
  messages: DialogueMessage[];
  progress: DialogueProgress;
  /** カードの下書きを作ったあとだけ入る。 */
  bridge: BridgePayload | null;
};

/** 保存されている歩み寄りの選択と、カードの下書き。 */
export type BridgePayload = BridgeSelection & {
  card: DialogueCard;
  /** AIによる下書きの作り直しを使い切ったか。 */
  limitReached: boolean;
};

export type BridgeSelection = {
  bridgeChoice: BridgeChoice;
  seedIds: string[];
  note: string;
};

/** 開始・続きの読みこみ・やり直しの返事。進行中の対話が無ければ null。 */
export type SessionResponse = { session: SessionPayload | null };

/** 会話の1往復の返事。安全の案内のときは、利用者の発言は保存されない。 */
export type TurnResponse = SessionPayload & { userMessageStored: boolean };

/**
 * カードの下書きの返事。保存されている選択をそのまま返す。
 * 作り直しを使い切ったあとの依頼は保存されないので、画面は必ずこの返事の中身を出す。
 */
export type CardResponse = { bridge: BridgePayload };

export type CompleteResponse = { completed: true };
