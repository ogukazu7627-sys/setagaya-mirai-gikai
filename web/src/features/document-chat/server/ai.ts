import "server-only";

import {
  generateText,
  type LanguageModel,
  type LanguageModelUsage,
  NoObjectGeneratedError,
  Output,
} from "ai";
import {
  isWithinDailyCostLimit,
  isWithinDailyPromptUsageLimit,
  recordChatUsage,
} from "@/features/chat/server/services/cost-tracker";
import { ChatError, ChatErrorCode } from "@/features/chat/shared/types/errors";
import { DEFAULT_INTERVIEW_CHAT_MODEL } from "@/lib/ai/models";
import { env } from "@/lib/env";
import { type ModelAnswer, modelAnswerSchema } from "../shared/schemas";

const PROMPT_NAME = "document-chat-answer";
/**
 * 1人が1日にAIを呼べる回数。1つの質問で、探し直しを入れて最大2回呼ぶ。
 * ふつうに調べものをする分には届かず、くり返し呼びつづける使い方は止まる数にしている。
 */
const DAILY_LIMIT = 80;

export type GenerateAnswerParams = {
  system: string;
  prompt: string;
  userId: string;
  sessionId: string;
  topicSlug: string;
  model?: LanguageModel;
};

/** 資料の箇所をもとにした、1回の答え。会話の中身は記録しない（使った量だけを記録する）。 */
export async function generateDocumentAnswer(
  params: GenerateAnswerParams
): Promise<ModelAnswer> {
  const { userId } = params;
  if (!(await isWithinDailyCostLimit(userId, env.chat.dailyUserCostLimitUsd)))
    throw new ChatError(ChatErrorCode.DAILY_COST_LIMIT_REACHED);
  if (!(await isWithinDailyPromptUsageLimit(userId, PROMPT_NAME, DAILY_LIMIT)))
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
        promptName: PROMPT_NAME,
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
      output: Output.object({ schema: modelAnswerSchema }),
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
