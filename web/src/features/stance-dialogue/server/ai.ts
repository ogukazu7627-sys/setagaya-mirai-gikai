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
import { cardDraftSchema, counterpartTurnSchema } from "../shared/schemas";

/**
 * 1人が1日に呼べる回数。1回の対話は、返事が5回ほど、カードが3回まで。
 * 何度かやり直しても届かず、くり返し呼びつづける使い方は止まる数にしている。
 */
const DAILY_LIMITS = {
  "stance-dialogue-counterpart": 40,
  "stance-dialogue-card": 12,
} as const;
type PromptName = keyof typeof DAILY_LIMITS;

type GenerateParams = {
  prompt: string;
  userId: string;
  sessionId: string;
  topicSlug: string;
  model?: LanguageModel;
};

async function generateStructured<T>(
  params: GenerateParams & { schema: z.ZodType<T>; promptName: PromptName }
): Promise<T> {
  const { userId, promptName } = params;
  if (!(await isWithinDailyCostLimit(userId, env.chat.dailyUserCostLimitUsd)))
    throw new ChatError(ChatErrorCode.DAILY_COST_LIMIT_REACHED);
  if (
    !(await isWithinDailyPromptUsageLimit(
      userId,
      promptName,
      DAILY_LIMITS[promptName]
    ))
  )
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
        promptName,
        model: typeof model === "string" ? model : model.modelId,
        usage,
        costUsd: detail.costUsd,
        metadata: {
          pageType: "stance-dialogue",
          topic: params.topicSlug,
          finishReason: detail.finishReason,
          stepCount: 0,
        },
      });
    } catch {
      console.error("Failed to record stance dialogue usage");
    }
  };

  try {
    const result = await generateText({
      model,
      prompt: params.prompt,
      output: Output.object({ schema: params.schema }),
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

/** 相手のAI（利用者と反対の側の声を預かる役）の、1回の返事。 */
export function generateCounterpartTurn(params: GenerateParams) {
  return generateStructured({
    ...params,
    schema: counterpartTurnSchema,
    promptName: "stance-dialogue-counterpart",
  });
}

/** まとめ役のAIによる、カードの下書き。 */
export function generateCardDraft(params: GenerateParams) {
  return generateStructured({
    ...params,
    schema: cardDraftSchema,
    promptName: "stance-dialogue-card",
  });
}
