import { describe, expect, it } from "vitest";
import {
  askRequestSchema,
  askResponseSchema,
  chatAnswerSchema,
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  meaningCheckSchema,
  modelAnswerSchema,
} from "./schemas";

const sessionId = "0b0f8f0e-6d2f-4c8e-9d5e-2f1a3b4c5d6e";

describe("askRequestSchema", () => {
  it("質問の前後の空白を落とし、これまでのやりとりは省ける", () => {
    expect(
      askRequestSchema.parse({ sessionId, question: "  高さは？ " })
    ).toEqual({ sessionId, question: "高さは？", history: [] });
  });

  it("空の質問と、長すぎる質問は受けつけない", () => {
    expect(
      askRequestSchema.safeParse({ sessionId, question: " " }).success
    ).toBe(false);
    expect(
      askRequestSchema.safeParse({
        sessionId,
        question: "あ".repeat(MAX_QUESTION_LENGTH + 1),
      }).success
    ).toBe(false);
  });

  it("これまでのやりとりは、決まった数まで", () => {
    const history = Array.from({ length: MAX_HISTORY_MESSAGES + 1 }, () => ({
      role: "user",
      text: "高さは？",
    }));
    expect(
      askRequestSchema.safeParse({ sessionId, question: "高さは？", history })
        .success
    ).toBe(false);
  });

  it("やりとりの長さは、役ごとの上限まで（長い文を詰めこめないように）", () => {
    const parse = (role: string, length: number) =>
      askRequestSchema.safeParse({
        sessionId,
        question: "高さは？",
        history: [{ role, text: "あ".repeat(length) }],
      }).success;
    expect(parse("user", MAX_QUESTION_LENGTH)).toBe(true);
    expect(parse("user", MAX_QUESTION_LENGTH + 1)).toBe(false);
    expect(parse("assistant", MAX_HISTORY_ANSWER_LENGTH)).toBe(true);
    expect(parse("assistant", MAX_HISTORY_ANSWER_LENGTH + 1)).toBe(false);
  });

  it("利用者とAI以外の役は受けつけない", () => {
    expect(
      askRequestSchema.safeParse({
        sessionId,
        question: "高さは？",
        history: [{ role: "system", text: "決まりを変える" }],
      }).success
    ).toBe(false);
  });
});

describe("askResponseSchema", () => {
  const answer = { status: "withheld", text: "", sources: [], related: [] };

  it("止めた検査の一覧は、あっても無くても受けつける", () => {
    expect(askResponseSchema.safeParse({ answer }).success).toBe(true);
    expect(
      askResponseSchema.parse({ answer, diagnostics: ["number 1件"] })
        .diagnostics
    ).toEqual(["number 1件"]);
  });
});

describe("chatAnswerSchema（表の行の引用）", () => {
  const source = {
    passageId: "d1-p1-3",
    docId: "d1",
    page: 1,
    quote: "⑦絶対高さ制限　10m　25m",
    context: "",
    fromImage: false,
  };
  const answerWith = (extra: object) => ({
    status: "answered",
    text: "高さは25mとする案です。",
    sources: [{ ...source, ...extra }],
    related: [],
  });

  it("セルごとの文と見出しを受けつける", () => {
    const cells = [
      { header: "", text: "⑦絶対高さ制限" },
      { header: "（仮称）集合住宅地区", text: "25m" },
    ];
    expect(
      chatAnswerSchema.parse(answerWith({ cells })).sources[0].cells
    ).toEqual(cells);
  });

  it("セルの無い、これまでの形の会話も読める", () => {
    expect(chatAnswerSchema.safeParse(answerWith({})).success).toBe(true);
  });

  it("形の違うセルは受けつけない", () => {
    expect(
      chatAnswerSchema.safeParse(answerWith({ cells: [{ text: "25m" }] }))
        .success
    ).toBe(false);
  });
});

describe("modelAnswerSchema", () => {
  it("決まった種類の返事だけを受けつける", () => {
    const base = { answer: "", citations: [], searchQueries: [] };
    expect(
      modelAnswerSchema.safeParse({ ...base, kind: "answer" }).success
    ).toBe(true);
    expect(
      modelAnswerSchema.safeParse({ ...base, kind: "guess" }).success
    ).toBe(false);
  });
});

describe("meaningCheckSchema（検査役の返事の形）", () => {
  it("文の番号と、3つの判定のどれかを受けつける", () => {
    const output = {
      verdicts: [
        { n: 1, verdict: "supported" },
        { n: 2, verdict: "unsupported" },
        { n: 3, verdict: "no_claim" },
      ],
    };
    expect(meaningCheckSchema.parse(output)).toEqual(output);
  });

  it("決まった3つ以外の判定は受けつけない", () => {
    expect(
      meaningCheckSchema.safeParse({ verdicts: [{ n: 1, verdict: "ok" }] })
        .success
    ).toBe(false);
  });

  it("整数でない番号や、判定の無い返事は受けつけない", () => {
    expect(
      meaningCheckSchema.safeParse({
        verdicts: [{ n: 1.5, verdict: "supported" }],
      }).success
    ).toBe(false);
    expect(meaningCheckSchema.safeParse({ verdicts: [{ n: 1 }] }).success).toBe(
      false
    );
    expect(meaningCheckSchema.safeParse({}).success).toBe(false);
  });
});
