import { describe, expect, it, vi } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import { STANCE_DIALOGUE_CONSENT_VERSION } from "../shared/consent";
import { HANDOFF_LINE, SAFETY_GUIDANCE } from "../shared/dialogue-lines";
import { MAX_EXCHANGE_REPLIES } from "../shared/dialogue-state";
import { StanceDialogueStorageError } from "../shared/records";
import type { CardDraft, CounterpartTurn } from "../shared/schemas";
import type { DialogueCard, DialogueMessage } from "../shared/types";
import {
  createStanceDialogueRoutes,
  MAX_CARD_GENERATIONS,
  type StanceDialogueDeps,
} from "./create-routes";
import { createMemoryRepository } from "./memory-repository";

const USER = "11111111-1111-4111-8111-111111111111";

class BudgetError extends Error {}

const reply: CounterpartTurn = {
  disposition: "reply",
  acknowledgement: "空のことが気になるのですね。",
  point: "区の説明では、140mは上限を新しくかけるためのものだそうです。",
  sourceIds: ["for-cap"],
  question: "この説明を聞いて、どう感じますか？",
  quickReplies: ["少し分かる"],
};

const draft: CardDraft = {
  startingPoint: "私は、空が心配で反対です。",
  understood: "暮らしを続けたい人がいることは分かります。",
  proposal: "高さのちがう案を見比べてから決めるなら、歩み寄れます。",
  openQuestion: "時間が足りるのかが気になります。",
};

function setup(overrides: Partial<StanceDialogueDeps> = {}) {
  const store = createMemoryRepository();
  const calls = { turn: [] as string[], card: [] as string[], budget: 0 };
  let user: { id: string } | null = { id: USER };
  const routes = createStanceDialogueRoutes(topic, {
    getUser: async () => user,
    checkBudgets: async () => {
      calls.budget++;
    },
    isBudgetError: (error) => error instanceof BudgetError,
    registerTelemetry: async () => undefined,
    generateTurn: async ({ prompt }) => {
      calls.turn.push(prompt);
      return reply;
    },
    generateCard: async ({ prompt }) => {
      calls.card.push(prompt);
      return draft;
    },
    repository: store.repository,
    newId: store.uuid,
    ...overrides,
  });
  const post = async (
    handler: (request: Request) => Promise<Response>,
    body: unknown
  ) => {
    const response = await handler(
      new Request("http://localhost/api/dialogue/test", {
        method: "POST",
        body: JSON.stringify(body),
      })
    );
    return { status: response.status, data: await response.json() };
  };
  const start = (stance = "against", reasonIds = ["against-reason-sky"]) =>
    post(routes.session, {
      action: "start",
      consented: true,
      consentVersion: STANCE_DIALOGUE_CONSENT_VERSION,
      stance,
      reasonIds,
    });
  const turn = (
    sessionId: string,
    turnIndex: number,
    extra: Record<string, unknown> = {}
  ) =>
    post(routes.turn, {
      sessionId,
      requestId: store.uuid(),
      turn: turnIndex,
      content: `答え${turnIndex}`,
      ...extra,
    });
  /** 相手のAIが役を降りるところまで進める。 */
  const reachBridge = async () => {
    const { data } = await start();
    const sessionId: string = data.session.sessionId;
    let next = 1;
    for (; next <= MAX_EXCHANGE_REPLIES + 2; next++)
      await turn(sessionId, next);
    return sessionId;
  };
  return {
    routes,
    post,
    start,
    turn,
    reachBridge,
    store,
    calls,
    signOut: () => {
      user = null;
    },
  };
}

describe("対話を始める", () => {
  it("立場と理由を保存し、相手のAIの最初の発言を返す", async () => {
    const { start, store, calls } = setup();
    const { status, data } = await start();
    expect(status).toBe(200);
    expect(data.session.stance).toBe("against");
    expect(data.session.messages).toHaveLength(1);
    expect(data.session.messages[0]).toMatchObject({
      role: "counterpart",
      phase: "listen",
      turnIndex: 0,
    });
    expect(data.session.messages[0].content).toContain(
      "賛成する人たちの声を預かっているAI"
    );
    expect(data.session.progress).toMatchObject({
      stage: "exchange",
      nextTurnIndex: 1,
    });
    expect(store.sessions[0].consentVersion).toBe(
      STANCE_DIALOGUE_CONSENT_VERSION
    );
    // 最初の発言は決まった言葉なので、AIは呼ばない。
    expect(calls.turn).toHaveLength(0);
  });

  it("利用者を確かめられないときは始めない", async () => {
    const { start, signOut, store } = setup();
    signOut();
    expect((await start()).status).toBe(401);
    expect(store.sessions).toHaveLength(0);
  });

  it("古い同意の版では始めない", async () => {
    const { post, routes, store } = setup();
    const { status } = await post(routes.session, {
      action: "start",
      consented: true,
      consentVersion: "old",
      stance: "for",
      reasonIds: [],
    });
    expect(status).toBe(400);
    expect(store.sessions).toHaveLength(0);
  });

  it("選んだ立場と反対の側の理由は受けつけない", async () => {
    const { start, store } = setup();
    expect((await start("against", ["for-reason-walk"])).status).toBe(400);
    expect(store.sessions).toHaveLength(0);
  });

  it("もう一度始めても、進行中の対話をそのまま返す", async () => {
    const { start, store } = setup();
    const first = await start();
    const second = await start("for", []);
    expect(second.data.session.sessionId).toBe(first.data.session.sessionId);
    expect(second.data.session.stance).toBe("against");
    expect(store.sessions).toHaveLength(1);
    expect(second.data.session.messages).toHaveLength(1);
  });

  it("続きを読みこむ。進行中の対話が無ければ null を返す", async () => {
    const { post, routes, start } = setup();
    expect(
      (await post(routes.session, { action: "resume" })).data.session
    ).toBeNull();
    const started = await start();
    const resumed = await post(routes.session, { action: "resume" });
    expect(resumed.data.session.sessionId).toBe(started.data.session.sessionId);
  });

  it("最初の発言の保存に失敗した対話も、読みこみ直すと続けられる", async () => {
    const { post, routes, start, store } = setup();
    const insert = store.repository.insertMessages;
    store.repository.insertMessages = async () => {
      throw new StanceDialogueStorageError("messages_save", "08006");
    };
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await start()).status).toBe(500);
    logged.mockRestore();
    store.repository.insertMessages = insert;

    const resumed = await post(routes.session, { action: "resume" });
    expect(resumed.data.session.messages).toHaveLength(1);
    expect(resumed.data.session.progress.nextTurnIndex).toBe(1);
  });

  it("やり直すと、前の対話は終わりにして、新しく始められる", async () => {
    const { post, routes, start, store } = setup();
    const first = await start();
    await post(routes.session, {
      action: "restart",
      sessionId: first.data.session.sessionId,
    });
    const second = await start("for", []);
    expect(second.data.session.sessionId).not.toBe(
      first.data.session.sessionId
    );
    expect(second.data.session.stance).toBe("for");
    expect(store.sessions[0].abandoned).toBe(true);
  });
});

describe("会話の1往復", () => {
  it("利用者の発言と相手のAIの返事を保存し、根拠の材料を付ける", async () => {
    const { start, turn, store, calls } = setup();
    const { data } = await start();
    const result = await turn(data.session.sessionId, 1);
    expect(result.status).toBe(200);
    expect(result.data.messages.map((m: DialogueMessage) => m.role)).toEqual([
      "counterpart",
      "user",
      "counterpart",
    ]);
    expect(result.data.messages[2]).toMatchObject({
      phase: "exchange",
      sourceIds: ["for-cap"],
      quickReplies: ["少し分かる"],
    });
    expect(result.data.userMessageStored).toBe(true);
    expect(store.messages.get(data.session.sessionId)).toHaveLength(3);
    expect(calls.budget).toBe(1);
    expect(calls.turn[0]).toContain("答え1");
  });

  it("決まった回数のあと、向こう側の気持ちを尋ね、答えたら役を降りる", async () => {
    const { start, turn } = setup();
    const { data } = await start();
    const sessionId = data.session.sessionId;
    let result = await turn(sessionId, 1);
    for (let next = 2; next <= MAX_EXCHANGE_REPLIES; next++)
      result = await turn(sessionId, next);
    expect(result.data.progress.stage).toBe("exchange");
    result = await turn(sessionId, MAX_EXCHANGE_REPLIES + 1);
    expect(result.data.progress.stage).toBe("mirror");
    expect(result.data.messages.at(-1).content).toContain(
      "賛成する人たちがいちばん守りたいもの"
    );
    result = await turn(sessionId, MAX_EXCHANGE_REPLIES + 2);
    expect(result.data.progress.stage).toBe("bridge");
    expect(result.data.messages.at(-1).content).toContain(HANDOFF_LINE);
    expect((await turn(sessionId, MAX_EXCHANGE_REPLIES + 3)).status).toBe(409);
  });

  it("2回答えたあとは、発言せずに次の段階へ進める。そのときAIは呼ばない", async () => {
    const { start, turn, calls } = setup();
    const { data } = await start();
    const sessionId = data.session.sessionId;
    expect(
      (await turn(sessionId, 1, { action: "advance", content: "" })).status
    ).toBe(409);
    await turn(sessionId, 1);
    await turn(sessionId, 2);
    const advanced = await turn(sessionId, 3, {
      action: "advance",
      content: "",
    });
    expect(advanced.status).toBe(200);
    expect(advanced.data.progress.stage).toBe("mirror");
    expect(advanced.data.userMessageStored).toBe(false);
    expect(calls.turn).toHaveLength(2);
  });

  it("番がずれた送信は受けつけず、何も保存しない", async () => {
    const { start, turn, store, calls } = setup();
    const { data } = await start();
    const result = await turn(data.session.sessionId, 2);
    expect(result.status).toBe(409);
    expect(store.messages.get(data.session.sessionId)).toHaveLength(1);
    expect(calls.turn).toHaveLength(0);
  });

  it("同じ送信をもう一度受けたら、保存済みの結果を返し、AIを呼び直さない", async () => {
    const { start, post, routes, store, calls } = setup();
    const { data } = await start();
    const body = {
      sessionId: data.session.sessionId,
      requestId: store.uuid(),
      turn: 1,
      content: "空が心配です",
    };
    const first = await post(routes.turn, body);
    const second = await post(routes.turn, body);
    expect(second.status).toBe(200);
    expect(second.data.messages).toEqual(first.data.messages);
    expect(calls.turn).toHaveLength(1);
  });

  it("安全の案内のときは、利用者の発言を保存せず、段階も進めない", async () => {
    const { start, turn, store } = setup({
      generateTurn: async () => ({
        ...reply,
        disposition: "safety",
      }),
    });
    const { data } = await start();
    const result = await turn(data.session.sessionId, 1);
    expect(result.data.userMessageStored).toBe(false);
    expect(result.data.messages.at(-1)).toMatchObject({
      phase: "pause",
      content: SAFETY_GUIDANCE,
    });
    expect(
      store.messages.get(data.session.sessionId)?.map((m) => m.role)
    ).toEqual(["counterpart", "counterpart"]);
    expect(result.data.progress).toMatchObject({
      stage: "exchange",
      answersGiven: 0,
      nextTurnIndex: 2,
    });
  });

  it("AIが返事を作れなくても、材料の要旨で会話を続ける", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { start, turn, store } = setup({
      generateTurn: async () => {
        throw new Error("model failed");
      },
    });
    const { data } = await start();
    const result = await turn(data.session.sessionId, 1);

    expect(result.status).toBe(200);
    expect(result.data.messages.at(-1)).toMatchObject({
      phase: "exchange",
      sourceIds: ["for-cap"],
    });
    expect(result.data.messages.at(-1).content).toContain(
      "こちらの側の記録から、要旨を1つ紹介します。"
    );
    expect(store.messages.get(data.session.sessionId)).toHaveLength(3);
    logged.mockRestore();
  });

  it("AIの呼び出しそのものが利用上限で断られたら、429 を返す", async () => {
    const { start, turn, store } = setup({
      generateTurn: async () => {
        throw new BudgetError();
      },
    });
    const { data } = await start();
    const result = await turn(data.session.sessionId, 1);
    expect(result.status).toBe(429);
    expect(store.messages.get(data.session.sessionId)).toHaveLength(1);
  });

  it("利用上限に達していたら 429 を返し、何も保存しない", async () => {
    const { start, turn, store } = setup({
      checkBudgets: async () => {
        throw new BudgetError();
      },
    });
    const { data } = await start();
    const result = await turn(data.session.sessionId, 1);
    expect(result.status).toBe(429);
    expect(store.messages.get(data.session.sessionId)).toHaveLength(1);
  });

  it("保存に失敗したら 500 を返し、ログには操作名とコードだけを残す", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { start, turn, store } = setup();
    const { data } = await start();
    store.repository.insertMessages = async () => {
      throw new StanceDialogueStorageError("messages_save", "08006");
    };

    const result = await turn(data.session.sessionId, 1, {
      content: "だれにも見せたくない話",
    });

    expect(result).toEqual({
      status: 500,
      data: { error: "返事を作れませんでした" },
    });
    expect(logged).toHaveBeenCalledWith(
      "Stance dialogue request failed",
      "StanceDialogueStorageError",
      { operation: "messages_save", code: "08006" }
    );
    expect(JSON.stringify(logged.mock.calls)).not.toContain(
      "だれにも見せたくない話"
    );
    logged.mockRestore();
  });

  it("ほかの人の対話には書きこめない", async () => {
    const { start, post, routes, store } = setup();
    const { data } = await start();
    store.sessions[0].userId = "someone-else";
    const result = await post(routes.turn, {
      sessionId: data.session.sessionId,
      requestId: store.uuid(),
      turn: 1,
      content: "こんにちは",
    });
    expect(result.status).toBe(404);
  });

  it("空の発言や長すぎる発言は受けつけない", async () => {
    const { start, turn } = setup();
    const { data } = await start();
    expect(
      (await turn(data.session.sessionId, 1, { content: " " })).status
    ).toBe(400);
    expect(
      (await turn(data.session.sessionId, 1, { content: "あ".repeat(1001) }))
        .status
    ).toBe(400);
  });
});

describe("カードを作る", () => {
  const selection = {
    bridgeChoice: "bridge",
    seedIds: ["seed-compare-heights"],
    note: "まずは見比べたい",
  };

  it("相手のAIが役を降りる前は、カードを作れない", async () => {
    const { start, post, routes } = setup();
    const { data } = await start();
    const result = await post(routes.card, {
      sessionId: data.session.sessionId,
      ...selection,
    });
    expect(result.status).toBe(409);
  });

  it("選んだ種とメモからカードの下書きを作り、保存する", async () => {
    const { reachBridge, post, routes, store, calls } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.card, { sessionId, ...selection });
    expect(result.status).toBe(200);
    expect(result.data.bridge).toEqual({
      bridgeChoice: "bridge",
      seedIds: ["seed-compare-heights"],
      note: "まずは見比べたい",
      card: draft,
      limitReached: false,
    });
    expect(store.outcomes.get(sessionId)).toMatchObject({
      bridgeChoice: "bridge",
      seedIds: ["seed-compare-heights"],
      note: "まずは見比べたい",
      generationCount: 1,
      finalCard: null,
    });
    expect(calls.card[0]).toContain("まずは見比べたい");
  });

  it("AIが下書きを作れなくても、選んだ内容からカードを返す", async () => {
    const { reachBridge, post, routes } = setup({
      generateCard: async () => {
        throw new Error("model failed");
      },
    });
    const sessionId = await reachBridge();
    const result = await post(routes.card, { sessionId, ...selection });
    expect(result.status).toBe(200);
    expect(result.data.bridge.card.proposal).toContain(
      "「高さのちがう案を並べて、見比べてから決める」"
    );
  });

  it("歩み寄るを選んだのに、種もメモも無ければ受けつけない", async () => {
    const { reachBridge, post, routes } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.card, {
      sessionId,
      bridgeChoice: "bridge",
      seedIds: [],
      note: "",
    });
    expect(result.status).toBe(400);
  });

  it("歩み寄れないは、種もメモも無くても選べる", async () => {
    const { reachBridge, post, routes, store } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.card, {
      sessionId,
      bridgeChoice: "no_bridge",
      seedIds: [],
      note: "",
    });
    expect(result.status).toBe(200);
    expect(store.outcomes.get(sessionId)?.bridgeChoice).toBe("no_bridge");
  });

  it("実在しない種は受けつけない", async () => {
    const { reachBridge, post, routes } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.card, {
      sessionId,
      bridgeChoice: "bridge",
      seedIds: ["seed-unknown"],
      note: "",
    });
    expect(result.status).toBe(400);
  });

  it("作り直しは決まった回数まで。最後の回で、使い切ったことを知らせる", async () => {
    const { reachBridge, post, routes, calls } = setup();
    const sessionId = await reachBridge();
    let result = await post(routes.card, { sessionId, ...selection });
    for (let count = 1; count < MAX_CARD_GENERATIONS; count++) {
      expect(result.data.bridge.limitReached).toBe(false);
      result = await post(routes.card, { sessionId, ...selection });
    }
    expect(result.data.bridge.limitReached).toBe(true);
    expect(calls.card).toHaveLength(MAX_CARD_GENERATIONS);
  });

  it("使い切ったあとの選び直しは保存せず、保存済みの選択とカードを返す", async () => {
    const { reachBridge, post, routes, store, calls } = setup();
    const sessionId = await reachBridge();
    for (let count = 0; count < MAX_CARD_GENERATIONS; count++)
      await post(routes.card, { sessionId, ...selection });

    const result = await post(routes.card, {
      sessionId,
      bridgeChoice: "no_bridge",
      seedIds: [],
      note: "やっぱり歩み寄れない",
    });

    // 画面が「歩み寄れない」の見出しで古い折衷案を出さないよう、保存済みの選択を返す。
    expect(result.data.bridge).toEqual({
      ...selection,
      card: draft,
      limitReached: true,
    });
    expect(store.outcomes.get(sessionId)?.bridgeChoice).toBe("bridge");
    expect(calls.card).toHaveLength(MAX_CARD_GENERATIONS);
  });

  it("長いメモでAIが失敗しても、保存できる長さのカードになり、読みこみ直せる", async () => {
    const { reachBridge, post, routes } = setup({
      generateCard: async () => {
        throw new Error("model failed");
      },
    });
    const sessionId = await reachBridge();
    const result = await post(routes.card, {
      sessionId,
      bridgeChoice: "bridge",
      seedIds: ["seed-compare-heights"],
      note: "あ".repeat(600),
    });

    expect(result.data.bridge.card.proposal.length).toBeLessThanOrEqual(400);
    const resumed = await post(routes.session, { action: "resume" });
    expect(resumed.status).toBe(200);
    expect(resumed.data.session.bridge.card).toEqual(result.data.bridge.card);
  });

  it("会話で出た材料の数字にうなずいた点は、カードに残る", async () => {
    const understood = "140mは上限だという説明は、もっともだと思います。";
    const { reachBridge, post, routes } = setup({
      generateCard: async () => ({ ...draft, understood }),
    });
    const sessionId = await reachBridge();
    const result = await post(routes.card, { sessionId, ...selection });
    expect(result.data.bridge.card.understood).toBe(understood);
  });
});

describe("完了する", () => {
  const finalCard: DialogueCard = {
    startingPoint: "私は反対です。",
    understood: "暮らしを続けたい人の気持ちは分かります。",
    proposal: "高さのちがう案を見比べてから決めてほしいです。",
    openQuestion: "",
  };

  it("利用者が書き直したカードを最終版として保存し、対話を完了にする", async () => {
    const { reachBridge, post, routes, store } = setup();
    const sessionId = await reachBridge();
    await post(routes.card, {
      sessionId,
      bridgeChoice: "bridge",
      seedIds: ["seed-compare-heights"],
      note: "",
    });
    const result = await post(routes.complete, {
      sessionId,
      card: finalCard,
      stanceAfter: "lean_against",
    });
    expect(result).toEqual({ status: 200, data: { completed: true } });
    expect(store.outcomes.get(sessionId)?.finalCard).toEqual(finalCard);
    expect(store.stancesAfter.get(sessionId)).toBe("lean_against");
    expect(store.sessions[0].completedAt).not.toBeNull();
    // 完了したあとにもう一度送っても、同じ結果を返す。
    expect(
      (await post(routes.complete, { sessionId, card: finalCard })).data
    ).toEqual({ completed: true });
  });

  it("下書きを作る前は完了にできない", async () => {
    const { reachBridge, post, routes, store } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.complete, { sessionId, card: finalCard });
    expect(result.status).toBe(409);
    expect(store.sessions[0].completedAt).toBeNull();
  });

  it("中身が空のカードは保存しない", async () => {
    const { reachBridge, post, routes } = setup();
    const sessionId = await reachBridge();
    const result = await post(routes.complete, {
      sessionId,
      card: {
        startingPoint: "",
        understood: "",
        proposal: "",
        openQuestion: "",
      },
    });
    expect(result.status).toBe(400);
  });

  it("完了した対話には、もう発言できない", async () => {
    const { reachBridge, post, routes, turn } = setup();
    const sessionId = await reachBridge();
    await post(routes.card, {
      sessionId,
      bridgeChoice: "no_bridge",
      seedIds: [],
      note: "",
    });
    await post(routes.complete, { sessionId, card: finalCard });
    expect((await turn(sessionId, 99)).status).toBe(409);
  });
});
