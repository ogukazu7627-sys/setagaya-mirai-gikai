import { z } from "zod";
import { DIALOGUE_ACTIONS, MAX_USER_MESSAGE_LENGTH } from "./dialogue-state";
import { BRIDGE_CHOICES, STANCES } from "./types";

export const MAX_REASONS = 2;
export const MAX_SEEDS = 2;
export const MAX_NOTE_LENGTH = 600;
export const MAX_CARD_FIELD_LENGTH = 400;

export const stanceSchema = z.enum(STANCES);

export const sessionRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("resume") }),
  z.object({
    action: z.literal("start"),
    consented: z.literal(true),
    consentVersion: z.string().min(1).max(80),
    stance: stanceSchema,
    reasonIds: z.array(z.string().max(80)).max(MAX_REASONS),
  }),
  z.object({ action: z.literal("restart"), sessionId: z.uuid() }),
]);

export const turnRequestSchema = z
  .object({
    sessionId: z.uuid(),
    requestId: z.uuid(),
    turn: z.number().int().min(1),
    action: z.enum(DIALOGUE_ACTIONS).default("answer"),
    content: z.string().trim().max(MAX_USER_MESSAGE_LENGTH).default(""),
  })
  .refine((value) => value.action !== "answer" || value.content.length > 0, {
    message: "content is required",
    path: ["content"],
  });

export const cardRequestSchema = z.object({
  sessionId: z.uuid(),
  bridgeChoice: z.enum(BRIDGE_CHOICES),
  seedIds: z.array(z.string().max(80)).max(MAX_SEEDS),
  note: z.string().trim().max(MAX_NOTE_LENGTH).default(""),
});

export const dialogueCardSchema = z.object({
  startingPoint: z.string().trim().max(MAX_CARD_FIELD_LENGTH),
  understood: z.string().trim().max(MAX_CARD_FIELD_LENGTH),
  proposal: z.string().trim().max(MAX_CARD_FIELD_LENGTH),
  openQuestion: z.string().trim().max(MAX_CARD_FIELD_LENGTH),
});

export const completeRequestSchema = z.object({
  sessionId: z.uuid(),
  card: dialogueCardSchema.refine(
    (card) => card.proposal.length > 0 || card.understood.length > 0,
    { message: "card is empty" }
  ),
  stanceAfter: stanceSchema.nullable().default(null),
});

/**
 * AIの出力の形。ここでは長さや個数を縛らない。
 * 縛ると、1字こえただけで返事全体が失敗になり、会話が止まるため。
 * 長すぎる部分は、組み立てるとき（resolve-turn.ts）に決まった言葉へ置きかえる。
 *
 * 発言は、受け・主張・問いのような枠に分けず、ひとまとまり（reply）で書かせる。
 * 枠に分けると、毎回おなじ形の返事になって、人と話している感じが無くなるため。
 */
export const counterpartTurnSchema = z.object({
  disposition: z.enum(["reply", "safety"]),
  /** 相手のAIの発言。話すとおりに、ひとまとまりで書く。 */
  reply: z.string(),
  /** 役を降りる返事でだけ使う。利用者が守りたいものの言い直し。ほかの返事では空。 */
  recognition: z.string(),
  sourceIds: z.array(z.string()),
  quickReplies: z.array(z.string()),
});
export type CounterpartTurn = z.infer<typeof counterpartTurnSchema>;

/**
 * 相手のAIの返事のうち、画面に出してよい長さと個数。
 * 短く返すよう指示していて、プロンプトに書いた字数はこれよりずっと小さい。
 * ここは、こえたら決まった言葉に置きかえる上限。
 */
export const COUNTERPART_LIMITS = {
  reply: 240,
  recognition: 200,
  quickReply: 40,
  quickReplies: 3,
  sourceIds: 2,
} as const;

/** まとめ役のAIが返すカードの下書き。長すぎる欄は、保存の前に切りつめる。 */
export const cardDraftSchema = z.object({
  startingPoint: z.string(),
  understood: z.string(),
  proposal: z.string(),
  openQuestion: z.string(),
});
export type CardDraft = z.infer<typeof cardDraftSchema>;
