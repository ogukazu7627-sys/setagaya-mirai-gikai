import { z } from "zod";
import {
  chatAnswerSchema,
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
} from "./schemas";
import type { HistoryMessage } from "./types";

const chatItemSchema = z.discriminatedUnion("role", [
  z.object({ id: z.string(), role: z.literal("user"), text: z.string() }),
  z.object({
    id: z.string(),
    role: z.literal("assistant"),
    answer: chatAnswerSchema,
  }),
]);
export type ChatItem = z.infer<typeof chatItemSchema>;

const storedChatSchema = z.object({
  sessionId: z.uuid(),
  items: z.array(chatItemSchema),
});
/** このタブの中（sessionStorage）に残しておく会話。サーバーには保存しない。 */
export type StoredChat = z.infer<typeof storedChatSchema>;

/** 残してある会話を読む。こわれていたり、形が古かったりしたら、無かったものとして扱う。 */
export function parseStoredChat(raw: string | null): StoredChat | null {
  if (!raw) return null;
  try {
    const parsed = storedChatSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** AIに渡す、これまでのやりとり。新しいほうから決まった数まで、長い文は切る。 */
export function toHistory(items: readonly ChatItem[]): HistoryMessage[] {
  return items.slice(-MAX_HISTORY_MESSAGES).map((item) =>
    item.role === "user"
      ? { role: item.role, text: item.text.slice(0, MAX_QUESTION_LENGTH) }
      : {
          role: item.role,
          text: item.answer.text.slice(0, MAX_HISTORY_ANSWER_LENGTH),
        }
  );
}
