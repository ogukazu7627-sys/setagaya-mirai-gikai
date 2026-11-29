import { describe, expect, it } from "vitest";
import {
  cardRequestSchema,
  completeRequestSchema,
  counterpartTurnSchema,
  MAX_CARD_FIELD_LENGTH,
  MAX_NOTE_LENGTH,
  sessionRequestSchema,
  turnRequestSchema,
} from "./schemas";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const REQUEST_ID = "22222222-2222-4222-8222-222222222222";

describe("sessionRequestSchema", () => {
  const start = {
    action: "start",
    consented: true,
    consentVersion: "v1",
    stance: "against",
    reasonIds: ["a", "b"],
  };

  it("同意・立場・理由2つまでの開始を受けつける", () => {
    expect(sessionRequestSchema.safeParse(start).success).toBe(true);
  });

  it("同意していない開始は受けつけない", () => {
    expect(
      sessionRequestSchema.safeParse({ ...start, consented: false }).success
    ).toBe(false);
  });

  it("理由が3つ以上の開始は受けつけない", () => {
    expect(
      sessionRequestSchema.safeParse({ ...start, reasonIds: ["a", "b", "c"] })
        .success
    ).toBe(false);
  });

  it("4段階のほかの立場は受けつけない", () => {
    expect(
      sessionRequestSchema.safeParse({ ...start, stance: "neutral" }).success
    ).toBe(false);
  });

  it("やり直しには、UUID の対話IDが要る", () => {
    expect(
      sessionRequestSchema.safeParse({ action: "restart", sessionId: "abc" })
        .success
    ).toBe(false);
    expect(
      sessionRequestSchema.safeParse({
        action: "restart",
        sessionId: SESSION_ID,
      }).success
    ).toBe(true);
  });
});

describe("turnRequestSchema", () => {
  const turn = { sessionId: SESSION_ID, requestId: REQUEST_ID, turn: 1 };

  it("発言の前後の空白を落とし、操作を省くと answer になる", () => {
    const parsed = turnRequestSchema.parse({
      ...turn,
      content: "  こんにちは  ",
    });
    expect(parsed).toMatchObject({ action: "answer", content: "こんにちは" });
  });

  it("空白だけの発言は受けつけない", () => {
    expect(
      turnRequestSchema.safeParse({ ...turn, content: "   " }).success
    ).toBe(false);
  });

  it("次の段階へ進む操作は、発言が無くても受けつける", () => {
    expect(
      turnRequestSchema.safeParse({ ...turn, action: "advance" }).success
    ).toBe(true);
  });

  it("番が0以下の送信は受けつけない", () => {
    expect(
      turnRequestSchema.safeParse({ ...turn, turn: 0, content: "あ" }).success
    ).toBe(false);
  });
});

describe("cardRequestSchema", () => {
  const card = { sessionId: SESSION_ID, bridgeChoice: "bridge", seedIds: [] };

  it("メモを省くと空文字になる", () => {
    expect(cardRequestSchema.parse(card).note).toBe("");
  });

  it("種が3つ以上、メモが長すぎる入力は受けつけない", () => {
    expect(
      cardRequestSchema.safeParse({ ...card, seedIds: ["a", "b", "c"] }).success
    ).toBe(false);
    expect(
      cardRequestSchema.safeParse({
        ...card,
        note: "あ".repeat(MAX_NOTE_LENGTH + 1),
      }).success
    ).toBe(false);
  });
});

describe("completeRequestSchema", () => {
  const card = {
    startingPoint: "私は反対です。",
    understood: "",
    proposal: "見比べてから決めてほしいです。",
    openQuestion: "",
  };

  it("話したあとの立場を省くと null になる", () => {
    expect(
      completeRequestSchema.parse({ sessionId: SESSION_ID, card }).stanceAfter
    ).toBeNull();
  });

  it("折衷案も、もっともだと思ったことも空白だけのカードは受けつけない", () => {
    expect(
      completeRequestSchema.safeParse({
        sessionId: SESSION_ID,
        card: { ...card, proposal: "   ", understood: " " },
      }).success
    ).toBe(false);
  });

  it("項目が長すぎるカードは受けつけない", () => {
    expect(
      completeRequestSchema.safeParse({
        sessionId: SESSION_ID,
        card: { ...card, proposal: "あ".repeat(MAX_CARD_FIELD_LENGTH + 1) },
      }).success
    ).toBe(false);
  });
});

describe("counterpartTurnSchema", () => {
  const turn = {
    disposition: "reply",
    acknowledgement: "",
    point: "",
    sourceIds: [],
    question: "",
    quickReplies: [],
  };

  it("長さや個数では落とさない（1字こえただけで返事全体が失敗にならないように）", () => {
    expect(
      counterpartTurnSchema.safeParse({
        ...turn,
        acknowledgement: "あ".repeat(1000),
        sourceIds: ["a", "b", "c"],
        quickReplies: ["a", "b", "c", "d"],
      }).success
    ).toBe(true);
  });

  it("形が合わない返事は受けつけない", () => {
    expect(
      counterpartTurnSchema.safeParse({ ...turn, disposition: "other" }).success
    ).toBe(false);
    expect(
      counterpartTurnSchema.safeParse({ disposition: "reply" }).success
    ).toBe(false);
  });
});
