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
  type CheckedAnswer,
  type CheckMeaning,
  isMeaningProblem,
  type MeaningCheckInput,
  resolveAnswerWithMeaningCheck,
} from "../shared/meaning-check";
import {
  type ResolveContext,
  resolveGenerationFailure,
} from "../shared/resolve-answer";
import {
  askRequestSchema,
  type MeaningCheckOutput,
  type ModelAnswer,
} from "../shared/schemas";
import type { ChatAnswer, Passage } from "../shared/types";
import { type AnswerRetry, buildAnswerPrompt } from "./prompt";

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

/** 検査役に渡すもの。答えの文と、引用した箇所だけ（質問や、これまでのやりとりは入れない）。 */
export type MeaningCheckParams = MeaningCheckInput & {
  userId: string;
  sessionId: string;
};

export type DocumentChatDeps = {
  getUser: () => Promise<{ id: string } | null>;
  /** 短い時間に送りすぎていないか。送りすぎなら false。 */
  allowRequest: (request: Request, userId: string) => Promise<boolean>;
  /** AIを呼ぶ前の利用上限の確認。上限に達していたら例外を投げる。 */
  checkBudgets: () => Promise<void>;
  isBudgetError: (error: unknown) => boolean;
  generateAnswer: (params: GenerateParams) => Promise<ModelAnswer>;
  /**
   * 答えの文が、引用した箇所に書かれていることと同じ意味かを、もう一度AIを呼んで確かめる。
   * 呼べなかったときは例外を投げる（そのときは、言葉の重なりの検査で判定する）。
   */
  checkMeaning: (params: MeaningCheckParams) => Promise<MeaningCheckOutput>;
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

    const generate = (
      found: Retrieved,
      allowSearch: boolean,
      retry?: AnswerRetry
    ) =>
      deps.generateAnswer({
        ...buildAnswerPrompt({
          subject: topic.subject,
          question,
          history,
          provided: found.provided,
          documents: topic.documents,
          allowSearch,
          retry,
        }),
        userId: user.id,
        sessionId,
        provided: found.provided,
      });

    /**
     * 検査役のAIを呼ぶ。呼べなかったとき（失敗・時間切れ・利用上限）は null を返し、
     * 呼べなかったことと失敗の種類だけをログに残す（答えの文は出さない）。
     * 一度呼べなかったら、この質問の中ではもう呼ばない（書き直した答えの検査で、もう一度待たないため）。
     */
    let meaningCheckDown = false;
    const checkMeaning: CheckMeaning = async (input) => {
      if (meaningCheckDown) return null;
      try {
        return await deps.checkMeaning({
          ...input,
          userId: user.id,
          sessionId,
        });
      } catch (error) {
        meaningCheckDown = true;
        if (deps.isBudgetError(error))
          console.warn("Document chat meaning check skipped", "limit");
        else
          console.error("Document chat meaning check failed", errorKind(error));
        return null;
      }
    };

    /** AIの返事を、機械の検査と意味の検査にかけて、画面に出してよい答えにする。 */
    const resolveChecked = (model: ModelAnswer, found: Retrieved) =>
      resolveAnswerWithMeaningCheck(model, context(found), checkMeaning);

    /**
     * 検査に通らなかった答えを、理由を伝えて1回だけ書き直させる。
     * 書き直した答えも同じ検査にかけ、通ったときだけ出す。
     * 通らなければ（AIを呼べなかったときも）、最初の結果（AIが根拠に選んだ資料の文）を見せる。
     */
    const rewrite = async (
      found: Retrieved,
      first: CheckedAnswer,
      retry: AnswerRetry
    ): Promise<Response> => {
      const firstJson = (extra: string[]) =>
        answerJson(first.answer, [...first.diagnostics, ...extra]);
      let model: ModelAnswer;
      try {
        model = await generate(found, false, retry);
      } catch (error) {
        if (!deps.isBudgetError(error))
          console.error("Document chat rewrite failed", errorKind(error));
        return firstJson(["rewrite failed"]);
      }
      const second = await resolveChecked(model, found);
      // 検査役が止めた答えの書き直しは、もう一度検査役に確かめてもらえたときだけ出す。
      // 検査役を呼べず、言葉の重なりだけで通ったものは出さない（資料の言葉のまま意味を変えた文は、
      // 言葉の重なりでは止まらない。書き直しは資料の言葉に寄るので、なおさら通りやすい）。
      const unconfirmed =
        second.meaningUnavailable === true &&
        retry.inspection.problems.some(isMeaningProblem);
      if (second.answer.status !== "answered" || unconfirmed) {
        console.warn(
          "Document chat rewrite withheld",
          second.diagnostics.join(", ") || model.kind
        );
        return firstJson(["rewrite", ...second.diagnostics]);
      }
      return answerJson(second.answer, [
        ...first.diagnostics,
        "rewrite ok",
        ...second.diagnostics,
      ]);
    };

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
        model = await generate(found, allowSearch);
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
      const resolved = await resolveChecked(model, found);
      if (!resolved.inspection)
        return answerJson(resolved.answer, resolved.diagnostics);
      // どの検査で止めたかだけを残す（質問や答えの中身は出さない）。
      console.warn(
        "Document chat answer withheld",
        resolved.diagnostics.join(", ")
      );
      return rewrite(found, resolved, {
        answer: model.answer,
        inspection: resolved.inspection,
      });
    };

    return answerFrom(retrieve(knowledge, question, history), true);
  }

  return { ask };
}
