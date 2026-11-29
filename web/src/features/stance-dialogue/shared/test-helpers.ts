import type { DialogueMessage, MessagePhase, MessageRole } from "./types";

/** テスト用に、発言の並びを短く書くための道具。 */
export function message(
  turnIndex: number,
  role: MessageRole,
  phase: MessagePhase,
  overrides: Partial<DialogueMessage> = {}
): DialogueMessage {
  return {
    id: `${role}-${turnIndex}`,
    role,
    phase,
    turnIndex,
    content: `${role}の発言${turnIndex}`,
    sourceIds: [],
    quickReplies: [],
    ...overrides,
  };
}

/** 最初のあいさつのあと、利用者が n 回答え、相手のAIが n 回返した状態。 */
export function exchanged(replies: number): DialogueMessage[] {
  const messages = [message(0, "counterpart", "listen")];
  for (let turn = 1; turn <= replies; turn++) {
    messages.push(message(turn, "user", "exchange"));
    messages.push(message(turn, "counterpart", "exchange"));
  }
  return messages;
}
