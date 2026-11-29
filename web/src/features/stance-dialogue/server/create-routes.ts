import "server-only";

import { NextResponse } from "next/server";
import type { z } from "zod";
import type {
  BridgePayload,
  CardResponse,
  CompleteResponse,
  SessionPayload,
  SessionResponse,
  TurnResponse,
} from "../shared/api-types";
import { STANCE_DIALOGUE_CONSENT_VERSION } from "../shared/consent";
import { composeOpening } from "../shared/dialogue-lines";
import {
  type DialogueAction,
  type DialogueProgress,
  deriveProgress,
  nextCounterpartPhase,
  rejectTurn,
  type TurnRejection,
  userMessagePhase,
} from "../shared/dialogue-state";
import { findMaterials, materialText } from "../shared/grounding";
import {
  type NewMessage,
  type OutcomeRecord,
  type SessionRecord,
  StaleTurnError,
  type StanceDialogueRepository,
  StanceDialogueStorageError,
  sortMessages,
} from "../shared/records";
import { replyMoveSeed } from "../shared/reply-moves";
import {
  type ResolvedTurn,
  resolveCard,
  resolveCounterpartTurn,
} from "../shared/resolve-turn";
import {
  type CardDraft,
  type CounterpartTurn,
  cardRequestSchema,
  completeRequestSchema,
  sessionRequestSchema,
  turnRequestSchema,
} from "../shared/schemas";
import { oppositeSide, sideOfStance } from "../shared/side";
import {
  areKnownSeeds,
  areReasonsOfSide,
  counterMaterialIds,
} from "../shared/topic-lookup";
import type { DialogueMessage, DialogueTopic } from "../shared/types";
import { buildCardPrompt, buildCounterpartPrompt } from "./prompt";

/** カードの下書きをAIに作り直してもらえる回数。 */
export const MAX_CARD_GENERATIONS = 3;

type GenerateParams = { prompt: string; userId: string; sessionId: string };

export type StanceDialogueDeps = {
  getUser: () => Promise<{ id: string } | null>;
  /** AIを呼ぶ前の利用上限の確認。上限に達していたら例外を投げる。 */
  checkBudgets: () => Promise<void>;
  isBudgetError: (error: unknown) => boolean;
  registerTelemetry: () => Promise<void>;
  generateTurn: (params: GenerateParams) => Promise<CounterpartTurn>;
  generateCard: (params: GenerateParams) => Promise<CardDraft>;
  repository: StanceDialogueRepository;
  newId: () => string;
};

const TURN_REJECTION_MESSAGES: Record<TurnRejection, string> = {
  not_started: "対話がまだ始まっていません。ページを再読み込みしてください。",
  bridge_reached:
    "相手のAIとの対話は終わっています。歩み寄りの案へ進んでください。",
  advance_too_early: "もう少し話してから、次へ進めます。",
  answer_required: "あなたの言葉で答えを書いてください。",
};

function json<Body>(body: Body, status = 200) {
  return NextResponse.json(body, { status });
}

function errorJson(message: string, status: number) {
  return json({ error: message }, status);
}

/** リクエストの本文を読み、形が合わなければ null を返す。 */
async function readBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema
): Promise<z.infer<Schema> | null> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}

function bridgePayload(outcome: OutcomeRecord): BridgePayload {
  return {
    bridgeChoice: outcome.bridgeChoice,
    seedIds: outcome.seedIds,
    note: outcome.note,
    card: outcome.aiCard,
    limitReached: outcome.generationCount >= MAX_CARD_GENERATIONS,
  };
}

function userTexts(messages: readonly DialogueMessage[]) {
  return messages
    .filter((message) => message.role === "user")
    .map((message) => message.content);
}

export function createStanceDialogueRoutes(
  topic: DialogueTopic,
  deps: StanceDialogueDeps
) {
  const { repository } = deps;

  function fail(error: unknown, message: string) {
    if (error instanceof StaleTurnError)
      return errorJson(
        "別の画面で対話が進みました。ページを再読み込みして続けてください。",
        409
      );
    if (deps.isBudgetError(error))
      return errorJson("本日のAI利用上限に達しました", 429);
    // 会話の中身はログに出さない。原因を追えるよう、種類と、保存の失敗なら操作名とコードだけを残す。
    const kind = error instanceof Error ? error.name : "unknown";
    if (error instanceof StanceDialogueStorageError)
      console.error("Stance dialogue request failed", kind, {
        operation: error.operation,
        code: error.code,
      });
    else console.error("Stance dialogue request failed", kind);
    return errorJson(message, 500);
  }

  async function sessionPayload(
    session: SessionRecord
  ): Promise<SessionPayload> {
    const messages = sortMessages(await repository.findMessages(session.id));
    const outcome = await repository.findOutcome(session.id);
    return {
      sessionId: session.id,
      stance: session.stance,
      reasonIds: session.reasonIds,
      messages,
      progress: deriveProgress(messages),
      bridge: outcome ? bridgePayload(outcome) : null,
    };
  }

  /** 本人の対話かを確かめる。ちがえば、返すべきエラーを渡す。 */
  async function authorize(sessionId: string) {
    const user = await deps.getUser();
    if (!user) return { error: errorJson("セッションを確認できません", 401) };
    const session = await repository.findSession(
      sessionId,
      user.id,
      topic.slug
    );
    if (!session) return { error: errorJson("対話が見つかりません", 404) };
    return { user, session };
  }

  /**
   * 相手のAIの最初の発言が無ければ入れる。
   * 対話の行だけができて最初の発言の保存に失敗した対話も、読みこみ直せば続けられるようにする。
   */
  async function ensureOpening(session: SessionRecord) {
    if ((await repository.findMessages(session.id)).length > 0) return;
    try {
      await repository.insertMessages(session.id, [
        {
          turnIndex: 0,
          role: "counterpart",
          phase: "listen",
          content: composeOpening({
            topic,
            stance: session.stance,
            reasonIds: session.reasonIds,
          }),
          sourceIds: [],
          quickReplies: [],
          requestId: deps.newId(),
        },
      ]);
    } catch (error) {
      // 同時に始まったもう一方が、先に最初の発言を入れていた。そのまま続ける。
      if (!(error instanceof StaleTurnError)) throw error;
    }
  }

  /** 進行中の対話が無ければ作り、相手のAIの最初の発言を入れる。 */
  async function startSession(
    userId: string,
    input: { stance: SessionRecord["stance"]; reasonIds: string[] }
  ) {
    let session = await repository.findActiveSession(topic.slug, userId);
    if (!session) {
      try {
        session = await repository.createSession({
          topicSlug: topic.slug,
          userId,
          stance: input.stance,
          reasonIds: input.reasonIds,
          consentVersion: STANCE_DIALOGUE_CONSENT_VERSION,
        });
      } catch (error) {
        // 同時に2回押されたときは、先にできたほうを使う。
        if (!(error instanceof StaleTurnError)) throw error;
        session = await repository.findActiveSession(topic.slug, userId);
        if (!session) throw error;
      }
    }
    await ensureOpening(session);
    return session;
  }

  /** 利用者の発言（あれば）に対する、相手のAIの返事を作る。 */
  async function reply(params: {
    session: SessionRecord;
    userId: string;
    progress: DialogueProgress;
    action: DialogueAction;
    conversation: readonly DialogueMessage[];
    needsModel: boolean;
  }): Promise<ResolvedTurn> {
    const { session, progress } = params;
    const phase = nextCounterpartPhase(progress, params.action);
    let response: CounterpartTurn | undefined;
    if (params.needsModel) {
      await deps.checkBudgets();
      try {
        response = await deps.generateTurn({
          prompt: buildCounterpartPrompt({
            topic,
            stance: session.stance,
            reasonIds: session.reasonIds,
            phase,
            exchangeRepliesLeft: progress.exchangeRepliesLeft,
            usedMaterialIds: progress.usedMaterialIds,
            messages: params.conversation,
            replyMoveSeed: replyMoveSeed(session.id),
          }),
          userId: params.userId,
          sessionId: session.id,
        });
      } catch (error) {
        if (deps.isBudgetError(error)) throw error;
        // AIが返事を作れなくても、会話は止めない。決まった言葉と材料の要旨で続ける。
        console.error(
          "Stance dialogue turn generation failed",
          error instanceof Error ? error.name : "unknown"
        );
      }
    }
    return resolveCounterpartTurn({
      topic,
      counterpartSide: oppositeSide(sideOfStance(session.stance)),
      phase,
      response,
      usedMaterialIds: progress.usedMaterialIds,
      preferredMaterialIds: counterMaterialIds(topic, session.reasonIds),
      userTexts: userTexts(params.conversation),
    });
  }

  return {
    session: async (request: Request) => {
      const input = await readBody(request, sessionRequestSchema);
      if (!input) return errorJson("入力を確認してください", 400);
      const user = await deps.getUser();
      if (!user) return errorJson("セッションを確認できません", 401);
      try {
        if (input.action === "restart") {
          const session = await repository.findSession(
            input.sessionId,
            user.id,
            topic.slug
          );
          if (!session) return errorJson("対話が見つかりません", 404);
          if (!session.completedAt)
            await repository.abandonSession(session.id, user.id);
          return json<SessionResponse>({ session: null });
        }
        if (input.action === "resume") {
          const active = await repository.findActiveSession(
            topic.slug,
            user.id
          );
          if (active) await ensureOpening(active);
          return json<SessionResponse>({
            session: active ? await sessionPayload(active) : null,
          });
        }

        if (input.consentVersion !== STANCE_DIALOGUE_CONSENT_VERSION)
          return errorJson("最新の同意事項を確認してください", 400);
        const reasonIds = [...new Set(input.reasonIds)];
        if (!areReasonsOfSide(topic, sideOfStance(input.stance), reasonIds))
          return errorJson("理由の選び方を確認してください", 400);
        const session = await startSession(user.id, {
          stance: input.stance,
          reasonIds,
        });
        return json<SessionResponse>({
          session: await sessionPayload(session),
        });
      } catch (error) {
        return fail(error, "対話を始められませんでした");
      }
    },

    turn: async (request: Request) => {
      await deps.registerTelemetry();
      const input = await readBody(request, turnRequestSchema);
      if (!input) return errorJson("入力を確認してください", 400);
      try {
        const auth = await authorize(input.sessionId);
        if (auth.error) return auth.error;
        const { user, session } = auth;

        // 返事が届かないまま送り直されたときは、保存済みの結果をそのまま返す。
        const replay = await repository.findMessagesByRequest(
          session.id,
          input.requestId
        );
        if (replay.length > 0)
          return json<TurnResponse>({
            ...(await sessionPayload(session)),
            userMessageStored: replay.some(
              (message) => message.role === "user"
            ),
          });
        if (session.completedAt)
          return errorJson("この対話は終わっています", 409);

        const messages = sortMessages(
          await repository.findMessages(session.id)
        );
        const progress = deriveProgress(messages);
        if (input.turn !== progress.nextTurnIndex) throw new StaleTurnError();
        const rejection = rejectTurn(progress, input.action);
        if (rejection)
          return errorJson(TURN_REJECTION_MESSAGES[rejection], 409);

        const userRow: NewMessage | null =
          input.action === "answer"
            ? {
                turnIndex: progress.nextTurnIndex,
                role: "user",
                phase: userMessagePhase(progress),
                content: input.content,
                sourceIds: [],
                quickReplies: [],
                requestId: input.requestId,
              }
            : null;
        const resolved = await reply({
          session,
          userId: user.id,
          progress,
          action: input.action,
          conversation: userRow
            ? [...messages, { ...userRow, id: input.requestId }]
            : messages,
          needsModel: userRow !== null,
        });

        const userMessageStored = userRow !== null && resolved.storeUser;
        await repository.insertMessages(session.id, [
          ...(userRow && userMessageStored ? [userRow] : []),
          {
            turnIndex: progress.nextTurnIndex,
            role: "counterpart",
            phase: resolved.phase,
            content: resolved.content,
            sourceIds: resolved.sourceIds,
            quickReplies: resolved.quickReplies,
            requestId: input.requestId,
          },
        ]);
        return json<TurnResponse>({
          ...(await sessionPayload(session)),
          userMessageStored,
        });
      } catch (error) {
        return fail(error, "返事を作れませんでした");
      }
    },

    card: async (request: Request) => {
      await deps.registerTelemetry();
      const input = await readBody(request, cardRequestSchema);
      if (!input) return errorJson("入力を確認してください", 400);
      try {
        const auth = await authorize(input.sessionId);
        if (auth.error) return auth.error;
        const { user, session } = auth;
        if (session.completedAt)
          return errorJson("この対話は終わっています", 409);
        const seedIds = [...new Set(input.seedIds)];
        if (!areKnownSeeds(topic, seedIds))
          return errorJson("歩み寄りの案の選び方を確認してください", 400);
        if (
          input.bridgeChoice === "bridge" &&
          seedIds.length === 0 &&
          input.note.length === 0
        )
          return errorJson("案を1つ選ぶか、あなたの案を書いてください", 400);

        const messages = sortMessages(
          await repository.findMessages(session.id)
        );
        const progress = deriveProgress(messages);
        if (progress.stage !== "bridge")
          return errorJson(
            "相手のAIとの対話が終わってから、まとめに進めます",
            409
          );
        const outcome = await repository.findOutcome(session.id);
        // 作り直しを使い切ったあとは、新しい選択を保存せず、保存済みのものを返す。
        if (outcome && outcome.generationCount >= MAX_CARD_GENERATIONS)
          return json<CardResponse>({ bridge: bridgePayload(outcome) });

        const selection = {
          topic,
          stance: session.stance,
          reasonIds: session.reasonIds,
          bridgeChoice: input.bridgeChoice,
          seedIds,
          note: input.note,
        };
        await deps.checkBudgets();
        let draft: CardDraft | undefined;
        try {
          draft = await deps.generateCard({
            prompt: buildCardPrompt({ ...selection, messages }),
            userId: user.id,
            sessionId: session.id,
          });
        } catch (error) {
          if (deps.isBudgetError(error)) throw error;
          // AIが下書きを作れなくても、選んだ内容からカードは作れる。
          console.error(
            "Stance dialogue card generation failed",
            error instanceof Error ? error.name : "unknown"
          );
        }
        const saved: OutcomeRecord = {
          bridgeChoice: input.bridgeChoice,
          seedIds,
          note: input.note,
          aiCard: resolveCard({
            ...selection,
            userTexts: userTexts(messages),
            shownMaterialTexts: findMaterials(
              topic,
              progress.usedMaterialIds
            ).map(materialText),
            draft,
          }),
          finalCard: null,
          generationCount: (outcome?.generationCount ?? 0) + 1,
        };
        await repository.saveOutcomeDraft({
          sessionId: session.id,
          bridgeChoice: saved.bridgeChoice,
          seedIds: saved.seedIds,
          note: saved.note,
          aiCard: saved.aiCard,
          generationCount: saved.generationCount,
        });
        return json<CardResponse>({ bridge: bridgePayload(saved) });
      } catch (error) {
        return fail(error, "カードを作れませんでした");
      }
    },

    complete: async (request: Request) => {
      const input = await readBody(request, completeRequestSchema);
      if (!input) return errorJson("カードの内容を確認してください", 400);
      try {
        const auth = await authorize(input.sessionId);
        if (auth.error) return auth.error;
        const { user, session } = auth;
        if (session.completedAt)
          return json<CompleteResponse>({ completed: true });
        if (!(await repository.findOutcome(session.id)))
          return errorJson("先にカードの下書きを作ってください", 409);
        const completed = await repository.completeSession({
          sessionId: session.id,
          userId: user.id,
          finalCard: input.card,
          stanceAfter: input.stanceAfter,
        });
        if (!completed) throw new StaleTurnError();
        return json<CompleteResponse>({ completed: true });
      } catch (error) {
        return fail(error, "カードを保存できませんでした");
      }
    },
  };
}
