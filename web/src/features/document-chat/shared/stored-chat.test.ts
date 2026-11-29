import { describe, expect, it } from "vitest";
import {
  askRequestSchema,
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
} from "./schemas";
import { type ChatItem, parseStoredChat, toHistory } from "./stored-chat";

const sessionId = "0b0f8f0e-6d2f-4c8e-9d5e-2f1a3b4c5d6e";
const user: ChatItem = { id: "u1", role: "user", text: "高さは？" };
const assistant: ChatItem = {
  id: "a1",
  role: "assistant",
  answer: {
    status: "answered",
    text: "25mとする案です。",
    sources: [
      {
        passageId: "d1-p1",
        docId: "d1",
        page: 1,
        quote: "25mとする案です",
        context: "",
        fromImage: false,
      },
    ],
    related: [],
  },
};

describe("parseStoredChat", () => {
  it("このタブに残した会話を読む", () => {
    const stored = { sessionId, items: [user, assistant] };
    expect(parseStoredChat(JSON.stringify(stored))).toEqual(stored);
  });

  it("何も残っていなければ null", () => {
    expect(parseStoredChat(null)).toBeNull();
  });

  it("こわれた中身は、無かったものとして扱う", () => {
    expect(parseStoredChat("{not json")).toBeNull();
    expect(
      parseStoredChat(JSON.stringify({ sessionId, items: "x" }))
    ).toBeNull();
    expect(
      parseStoredChat(JSON.stringify({ sessionId: "x", items: [] }))
    ).toBeNull();
  });

  it("答えの形が古い会話は、無かったものとして扱う（画面を落とさない）", () => {
    expect(
      parseStoredChat(
        JSON.stringify({
          sessionId,
          items: [{ id: "a1", role: "assistant", answer: { text: "古い形" } }],
        })
      )
    ).toBeNull();
  });
});

describe("toHistory", () => {
  it("利用者の質問と、AIの答えの文を、順に並べる", () => {
    expect(toHistory([user, assistant])).toEqual([
      { role: "user", text: "高さは？" },
      { role: "assistant", text: "25mとする案です。" },
    ]);
  });

  it("新しいほうから決まった数まで、長い文は切る", () => {
    const many = Array.from(
      { length: MAX_HISTORY_MESSAGES + 3 },
      (_, index): ChatItem => ({
        id: `u${index}`,
        role: "user",
        text: `質問${index}${"あ".repeat(MAX_QUESTION_LENGTH)}`,
      })
    );
    const history = toHistory(many);
    expect(history).toHaveLength(MAX_HISTORY_MESSAGES);
    expect(
      history.at(-1)?.text.startsWith(`質問${MAX_HISTORY_MESSAGES + 2}`)
    ).toBe(true);
    expect(history[0].text).toHaveLength(MAX_QUESTION_LENGTH);
  });

  it("できあがったやりとりは、API が受けつける形におさまる", () => {
    const many = Array.from(
      { length: MAX_HISTORY_MESSAGES + 3 },
      (_, index): ChatItem => ({
        ...assistant,
        id: `a${index}`,
        answer: {
          ...assistant.answer,
          text: "あ".repeat(MAX_HISTORY_ANSWER_LENGTH * 2),
        },
      })
    );
    expect(
      askRequestSchema.safeParse({
        sessionId,
        question: "高さは？",
        history: toHistory(many),
      }).success
    ).toBe(true);
  });
});
