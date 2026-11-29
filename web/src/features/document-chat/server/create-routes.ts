import "server-only";

import { NextResponse } from "next/server";
import type { AskResponse } from "../shared/api-types";
import {
  type DocumentChatKnowledge,
  type Retrieved,
  retrieve,
  retrieveAgain,
} from "../shared/knowledge";
import {
  type ResolveContext,
  resolveAnswerWithDiagnostics,
  resolveGenerationFailure,
} from "../shared/resolve-answer";
import { askRequestSchema, type ModelAnswer } from "../shared/schemas";
import type { ChatAnswer, Passage } from "../shared/types";
import { buildAnswerPrompt } from "./prompt";

export type GenerateParams = {
  /** AIへの決まり。 */
  system: string;
  /** 資料の箇所・これまでのやりとり・質問（どれもデータ）。 */
  prompt: string;
  userId: string;
  sessionId: string;
  /** AIに渡した箇所。AIを使わない見本が、返事を作るのに使う。 */
  provided: readonly Passage[];
};

export type DocumentChatDeps = {
  getUser: () => Promise<{ id: string } | null>;
  /** 短い時間に送りすぎていないか。送りすぎなら false。 */
  allowRequest: (request: Request, userId: string) => Promise<boolean>;
  /** AIを呼ぶ前の利用上限の確認。上限に達していたら例外を投げる。 */
  checkBudgets: () => Promise<void>;
  isBudgetError: (error: unknown) => boolean;
  generateAnswer: (params: GenerateParams) => Promise<ModelAnswer>;
};

const MESSAGES = {
  noUser: "もう一度、ページを開き直してください。",
  badRequest: "質問を読み取れませんでした。短くして送り直してください。",
  tooFast:
    "短い時間に質問が続いています。少し待ってから、もう一度お試しください。",
  limitReached:
    "たくさんの質問をありがとうございます。きょうのAIの利用上限に達しました。あした、またお試しください。",
  failed: "うまくいきませんでした。時間をおいて、もう一度お試しください。",
} as const;

function errorJson(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function answerJson(answer: ChatAnswer, diagnostics: string[] = []) {
  return NextResponse.json({
    answer,
    ...(diagnostics.length > 0 ? { diagnostics } : {}),
  } satisfies AskResponse);
}

/** ログに残す、失敗の種類。質問や答えの中身は出さない。 */
function errorKind(error: unknown) {
  return error instanceof Error ? error.name : "unknown";
}

export function createDocumentChatRoutes(
  knowledge: DocumentChatKnowledge,
  deps: DocumentChatDeps
) {
  const { topic } = knowledge;

  /** AIを呼ぶ前の確認。止めるときは、その返事を返す。 */
  async function precheck(request: Request, userId: string) {
    try {
      if (!(await deps.allowRequest(request, userId)))
        return errorJson(MESSAGES.tooFast, 429);
      await deps.checkBudgets();
      return null;
    } catch (error) {
      if (deps.isBudgetError(error))
        return errorJson(MESSAGES.limitReached, 429);
      console.error("Document chat precheck failed", errorKind(error));
      return errorJson(MESSAGES.failed, 500);
    }
  }

  async function ask(request: Request) {
    const user = await deps.getUser();
    if (!user) return errorJson(MESSAGES.noUser, 401);

    const parsed = askRequestSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!parsed.success) return errorJson(MESSAGES.badRequest, 400);
    const { sessionId, question, history } = parsed.data;

    const stopped = await precheck(request, user.id);
    if (stopped) return stopped;

    const context = (found: Retrieved): ResolveContext => ({
      subject: topic.subject,
      question,
      provided: found.provided,
      nearest: found.nearest,
      documents: topic.documents,
    });

    /**
     * 渡した箇所でAIに聞いて、答えを組み立てる。
     * AIが「別の言葉で探したい」と返したら、探し直して、もう一度だけ聞く。
     */
    const answerFrom = async (
      found: Retrieved,
      allowSearch: boolean
    ): Promise<Response> => {
      let model: ModelAnswer;
      try {
        model = await deps.generateAnswer({
          ...buildAnswerPrompt({
            subject: topic.subject,
            question,
            history,
            provided: found.provided,
            documents: topic.documents,
            allowSearch,
          }),
          userId: user.id,
          sessionId,
          provided: found.provided,
        });
      } catch (error) {
        if (deps.isBudgetError(error))
          return errorJson(MESSAGES.limitReached, 429);
        console.error("Document chat generation failed", errorKind(error));
        // AIを呼べなくても、近い箇所は資料の文のまま見せられる。
        return answerJson(resolveGenerationFailure(context(found)));
      }
      if (allowSearch && model.kind === "search")
        return answerFrom(
          retrieveAgain(knowledge, found, model.searchQueries),
          false
        );
      const { answer, diagnostics } = resolveAnswerWithDiagnostics(
        model,
        context(found)
      );
      // どの検査で止めたかだけを残す（質問や答えの中身は出さない）。
      if (diagnostics.length > 0)
        console.warn("Document chat answer withheld", diagnostics.join(", "));
      return answerJson(answer, diagnostics);
    };

    return answerFrom(retrieve(knowledge, question, history), true);
  }

  return { ask };
}
