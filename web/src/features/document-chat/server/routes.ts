import "server-only";

import {
  checkSystemDailyCostLimit,
  checkSystemMonthlyCostLimit,
} from "@/features/chat/server/services/system-cost-guard";
import { ChatError, ChatErrorCode } from "@/features/chat/shared/types/errors";
import { getPublicCommentActor } from "@/features/public-comment/minpaku/server/auth";
import { consumeAnonymousRateLimit } from "@/lib/api/anonymous-rate-limit";
import { checkDocumentAnswerMeaning, generateDocumentAnswer } from "./ai";
import { createDocumentChatRoutes } from "./create-routes";
import { type DocumentChatTopicKey, documentChatKnowledge } from "./knowledge";
import { buildMeaningCheckPrompt } from "./meaning-prompt";

const BUDGET_ERROR_CODES: readonly string[] = [
  ChatErrorCode.DAILY_COST_LIMIT_REACHED,
  ChatErrorCode.DAILY_REQUEST_LIMIT_REACHED,
  ChatErrorCode.SYSTEM_DAILY_COST_LIMIT_REACHED,
  ChatErrorCode.SYSTEM_MONTHLY_COST_LIMIT_REACHED,
];

/**
 * 10分のあいだに送れる質問の数。1人あたりと、同じ接続元（IP）あたり。
 * 読んで考えながら聞く使い方なら届かない数にしている
 * （AIの費用の上限はサイトのほかの機能と共通なので、ここで使いすぎを早めに止める）。
 */
const RATE_LIMIT = {
  windowMs: 10 * 60 * 1000,
  perUser: 12,
  perIp: 30,
} as const;

/** 事案ごとの API。実際のAI・利用者の確認・利用上限をつないだもの。 */
export function documentChatRoutes(key: DocumentChatTopicKey) {
  const knowledge = documentChatKnowledge(key);
  return createDocumentChatRoutes(knowledge, {
    // 匿名のままでも使える。Google ログインは求めない。
    getUser: getPublicCommentActor,
    allowRequest: (request, userId) =>
      consumeAnonymousRateLimit({
        request,
        installationId: userId,
        routeKey: `document-chat:${knowledge.topic.slug}`,
        windowMs: RATE_LIMIT.windowMs,
        installationLimit: RATE_LIMIT.perUser,
        ipLimit: RATE_LIMIT.perIp,
      }),
    checkBudgets: async () => {
      await checkSystemDailyCostLimit();
      await checkSystemMonthlyCostLimit();
    },
    isBudgetError: (error) =>
      error instanceof ChatError && BUDGET_ERROR_CODES.includes(error.code),
    generateAnswer: ({ system, prompt, userId, sessionId }) =>
      generateDocumentAnswer({
        system,
        prompt,
        userId,
        sessionId,
        topicSlug: knowledge.topic.slug,
      }),
    checkMeaning: ({ sentences, cited, userId, sessionId }) =>
      checkDocumentAnswerMeaning({
        ...buildMeaningCheckPrompt({
          sentences,
          cited,
          documents: knowledge.topic.documents,
        }),
        userId,
        sessionId,
        topicSlug: knowledge.topic.slug,
      }),
  });
}
