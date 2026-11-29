import "server-only";

import {
  checkSystemDailyCostLimit,
  checkSystemMonthlyCostLimit,
} from "@/features/chat/server/services/system-cost-guard";
import { ChatError, ChatErrorCode } from "@/features/chat/shared/types/errors";
import { getPublicCommentActor } from "@/features/public-comment/minpaku/server/auth";
import { registerNodeTelemetry } from "@/lib/telemetry/register";
import { CHITOSE_KARASUYAMA_TOPIC } from "../chitose-karasuyama/topic";
import type { DialogueTopic } from "../shared/types";
import { generateCardDraft, generateCounterpartTurn } from "./ai";
import { createStanceDialogueRoutes } from "./create-routes";
import { stanceDialogueRepository } from "./repository";

const TOPICS = {
  "chitose-karasuyama": CHITOSE_KARASUYAMA_TOPIC,
} satisfies Record<string, DialogueTopic>;

export type StanceDialogueTopicKey = keyof typeof TOPICS;

const BUDGET_ERROR_CODES: readonly string[] = [
  ChatErrorCode.DAILY_COST_LIMIT_REACHED,
  ChatErrorCode.DAILY_REQUEST_LIMIT_REACHED,
  ChatErrorCode.SYSTEM_DAILY_COST_LIMIT_REACHED,
  ChatErrorCode.SYSTEM_MONTHLY_COST_LIMIT_REACHED,
];

/** 題材ごとの API。実際の保存先・AI・利用者の確認をつないだもの。 */
export function stanceDialogueRoutes(key: StanceDialogueTopicKey) {
  const topic = TOPICS[key];
  return createStanceDialogueRoutes(topic, {
    // 匿名のままでも使える。Google ログインは求めない。
    getUser: getPublicCommentActor,
    checkBudgets: async () => {
      await checkSystemDailyCostLimit();
      await checkSystemMonthlyCostLimit();
    },
    isBudgetError: (error) =>
      error instanceof ChatError && BUDGET_ERROR_CODES.includes(error.code),
    registerTelemetry: registerNodeTelemetry,
    generateTurn: (params) =>
      generateCounterpartTurn({ ...params, topicSlug: topic.slug }),
    generateCard: (params) =>
      generateCardDraft({ ...params, topicSlug: topic.slug }),
    repository: stanceDialogueRepository,
    newId: () => crypto.randomUUID(),
  });
}
