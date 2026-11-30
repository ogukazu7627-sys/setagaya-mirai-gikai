import "server-only";

import {
  generateText,
  type LanguageModel,
  type LanguageModelUsage,
  NoObjectGeneratedError,
  Output,
} from "ai";
import type { z } from "zod";
import {
  isWithinDailyCostLimit,
  isWithinDailyPromptUsageLimit,
  recordChatUsage,
} from "@/features/chat/server/services/cost-tracker";
import { ChatError, ChatErrorCode } from "@/features/chat/shared/types/errors";
import { DEFAULT_INTERVIEW_CHAT_MODEL } from "@/lib/ai/models";
import { env } from "@/lib/env";
import {
  type MeaningCheckOutput,
  type ModelAnswer,
  meaningCheckSchema,
  modelAnswerSchema,
} from "../shared/schemas";

/** AIの呼び出しの種類ごとの、利用量の記録の名前と、1人が1日に呼べる回数。 */
type CallKind<T> = {
  promptName: string;
  dailyLimit: number;
  schema: z.ZodType<T>;
  /**
   * これより長くかかったら、あきらめる。
   * 打ち切った呼び出しは、使った量が分からないので記録されない（1日の回数にも費用にも数えられない）。
   */
  timeoutMs?: number;
};

/**
 * 答えを書く呼び出し。1つの質問で、探し直しと書き直しを入れて最大3回呼ぶ。
 * ふつうに調べものをする分には届かず、くり返し呼びつづける使い方は止まる数にしている。
 */
const ANSWER: CallKind<ModelAnswer> = {
  promptName: "document-chat-answer",
  dailyLimit: 80,
  schema: modelAnswerSchema,
};

/**
 * 意味の検査の呼び出し。1つの質問で、最初の答えと書き直した答えの最大2回呼ぶ。
 * 回数の上限に達したときや、返事が遅いときは、言葉の重なりの検査で判定する（答えは止めない）。
 * 答えの呼び出しのあとにしか呼ばないので、回数が答えの呼び出しをこえることはない。
 * 入力は引用した箇所と答えの文だけ、出力は文の数だけの判定なので、ふつうは数秒で返る。
 * API の制限時間（60秒）の中で、答えの呼び出しの分を残せるように、待つのは12秒までにしている。
 */
const MEANING_CHECK: CallKind<MeaningCheckOutput> = {
  promptName: "document-chat-meaning-check",
  dailyLimit: 80,
  schema: meaningCheckSchema,
  timeoutMs: 12_000,
};

export type DocumentChatCallParams = {
  system: string;
  prompt: string;
  userId: string;
  sessionId: string;
  topicSlug: string;
  model?: LanguageModel;
};

/** AIを1回呼ぶ。会話の中身は記録しない（使った量だけを記録する）。 */
async function generate<T>(
  kind: CallKind<T>,
  params: DocumentChatCallParams
): Promise<T> {
  const { userId } = params;
  const [withinCost, withinCount] = await Promise.all([
    isWithinDailyCostLimit(userId, env.chat.dailyUserCostLimitUsd),
    isWithinDailyPromptUsageLimit(userId, kind.promptName, kind.dailyLimit),
  ]);
  if (!withinCost) throw new ChatError(ChatErrorCode.DAILY_COST_LIMIT_REACHED);
  if (!withinCount)
    throw new ChatError(ChatErrorCode.DAILY_REQUEST_LIMIT_REACHED);

  const model = params.model ?? DEFAULT_INTERVIEW_CHAT_MODEL;
  const record = async (
    usage: LanguageModelUsage,
    detail: { costUsd?: number; finishReason: string | null }
  ) => {
    try {
      await recordChatUsage({
        userId,
        sessionId: params.sessionId,
        promptName: kind.promptName,
        model: typeof model === "string" ? model : model.modelId,
        usage,
        costUsd: detail.costUsd,
        metadata: {
          pageType: "document-chat",
          topic: params.topicSlug,
          finishReason: detail.finishReason,
          stepCount: 0,
        },
      });
    } catch {
      console.error("Failed to record document chat usage");
    }
  };

  try {
    const result = await generateText({
      model,
      system: params.system,
      prompt: params.prompt,
      output: Output.object({ schema: kind.schema }),
      abortSignal: kind.timeoutMs
        ? AbortSignal.timeout(kind.timeoutMs)
        : undefined,
    });
    const gatewayCost = result.providerMetadata?.gateway?.cost;
    await record(result.usage, {
      costUsd: typeof gatewayCost === "number" ? gatewayCost : undefined,
      finishReason: result.finishReason ?? null,
    });
    return result.output;
  } catch (error) {
    // 形の合わない返事でも、AIは呼ばれて費用がかかっている。
    // 記録しないと、1日の上限に数えられないまま何度でも呼べてしまう。
    if (NoObjectGeneratedError.isInstance(error) && error.usage)
      await record(error.usage, { finishReason: error.finishReason ?? null });
    throw error;
  }
}

/** 資料の箇所をもとにした、1回の答え。 */
export function generateDocumentAnswer(
  params: DocumentChatCallParams
): Promise<ModelAnswer> {
  return generate(ANSWER, params);
}

/** 答えの文を、引用した箇所の文と読み比べる、1回の検査。 */
export function checkDocumentAnswerMeaning(
  params: DocumentChatCallParams
): Promise<MeaningCheckOutput> {
  return generate(MEANING_CHECK, params);
}
