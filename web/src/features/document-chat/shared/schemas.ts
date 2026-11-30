import { z } from "zod";
import { ANSWER_STATUSES } from "./types";

export const MAX_QUESTION_LENGTH = 300;
/** AIに渡す、これまでのやりとりの数。直前の話の続き（「それはいつ？」）が分かる分だけ。 */
export const MAX_HISTORY_MESSAGES = 6;
/**
 * やりとりの1つあたりの長さ。画面が出す答えは700字までなので、それより少し長いところで切る。
 * やりとりは利用者の端末から送られてくる（サーバーには保存していない）ので、
 * 長い文を詰めこんでAIの費用を増やせないよう、役ごとに上限を分けている。
 */
export const MAX_HISTORY_ANSWER_LENGTH = 800;

export const askRequestSchema = z.object({
  sessionId: z.uuid(),
  question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  history: z
    .array(
      z.discriminatedUnion("role", [
        z.object({
          role: z.literal("user"),
          text: z.string().trim().max(MAX_QUESTION_LENGTH),
        }),
        z.object({
          role: z.literal("assistant"),
          text: z.string().trim().max(MAX_HISTORY_ANSWER_LENGTH),
        }),
      ])
    )
    .max(MAX_HISTORY_MESSAGES)
    .default([]),
});
export type AskRequest = z.infer<typeof askRequestSchema>;

export const MODEL_ANSWER_KINDS = [
  "answer",
  "search",
  "not_found",
  "no_opinion",
  "out_of_scope",
] as const;

/**
 * AIの出力の形。ここでは長さや個数を縛らない。
 * 縛ると、1字こえただけで返事全体が失敗になるため。
 * 長さ・引用・数字は、組み立てるとき（resolve-answer.ts）に確かめる。
 */
export const modelAnswerSchema = z.object({
  kind: z.enum(MODEL_ANSWER_KINDS),
  answer: z.string(),
  citations: z.array(z.object({ passageId: z.string(), quote: z.string() })),
  searchQueries: z.array(z.string()),
});
export type ModelAnswer = z.infer<typeof modelAnswerSchema>;

const answerSourceSchema = z.object({
  passageId: z.string(),
  docId: z.string(),
  page: z.number(),
  quote: z.string(),
  cells: z.array(z.object({ header: z.string(), text: z.string() })).optional(),
  context: z.string(),
  fromImage: z.boolean(),
});

/**
 * 画面に出す答えの形。
 * サーバーの返事と、このタブに残しておいた会話を読むときに確かめる
 * （形が変わったあとに古い会話を開いても、画面が落ちないように）。
 */
export const chatAnswerSchema = z.object({
  status: z.enum(ANSWER_STATUSES),
  text: z.string(),
  sources: z.array(answerSourceSchema),
  related: z.array(answerSourceSchema),
});

export const askResponseSchema = z.object({
  answer: chatAnswerSchema,
  /**
   * AIの答えが検査に通らなかったときの、外れた検査の一覧（「sentence_overlap 4/10」など）。
   * 書き直させたときは、そのあとに「rewrite ok」（書き直しが通った）か、
   * 「rewrite」と書き直しで外れた検査、「rewrite failed」（書き直しを作れなかった）が続く。
   * 答えの中身はふくまない。画面には出さず、どの検査が効きすぎているかを確かめるのに使う。
   */
  diagnostics: z.array(z.string()).optional(),
});
