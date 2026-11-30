import { NextResponse } from "next/server";
import { createDocumentChatRoutes } from "@/features/document-chat/server/create-routes";
import { documentChatKnowledge } from "@/features/document-chat/server/knowledge";
import { toMeaningCheckOutput } from "@/features/document-chat/shared/meaning-check";
import { excerptOf } from "@/features/document-chat/shared/resolve-answer";
import type { ModelAnswer } from "@/features/document-chat/shared/schemas";

/**
 * 開発用の見本ページのための API。AIもデータベースも使わない。
 * /dev 以下は、本番ではミドルウェアが 404 にする。
 */
const knowledge = documentChatKnowledge("komazawa");
const pinnedIds = new Set(knowledge.pinned.map((passage) => passage.id));

function reply(kind: ModelAnswer["kind"]): ModelAnswer {
  return { kind, answer: "", citations: [], searchQueries: [] };
}

const routes = createDocumentChatRoutes(knowledge, {
  getUser: async () => ({ id: "dev-preview-user" }),
  allowRequest: async () => true,
  checkBudgets: async () => undefined,
  isBudgetError: () => false,
  // AIのかわりに、質問にいちばん近い箇所の頭を引用して返す。
  generateAnswer: async ({ prompt, provided }) => {
    const question = /<question>([\s\S]*)<\/question>/.exec(prompt)?.[1] ?? "";
    if (question.includes("賛成")) return reply("no_opinion");
    if (question.includes("天気")) return reply("out_of_scope");
    if (question.includes("止める"))
      return { ...reply("answer"), answer: "資料にない数字は9999mです。" };
    const nearest = provided.filter((passage) => !pinnedIds.has(passage.id));
    if (nearest.length === 0) return reply("not_found");
    // 答えの文は、いちばん近い箇所の最初の文をそのまま使う
    // （資料の言葉とかけ離れた文は、本物と同じ検査で止まるため）。
    const quotes = nearest.slice(0, 2).map((passage) => ({
      passageId: passage.id,
      quote: excerptOf(
        passage.text.split("\n").find((line) => line.length >= 12) ??
          passage.text,
        80
      ).replace(/…$/, ""),
    }));
    return {
      kind: "answer",
      answer: `見本の返事です。${quotes[0].quote}`,
      citations: quotes,
      searchQueries: [],
    };
  },
  // 検査役のAIのかわりに、どの文も「書かれている」と返す（見本の答えは、資料の文そのままなので）。
  checkMeaning: async ({ sentences }) =>
    toMeaningCheckOutput(sentences.map(() => "supported")),
});

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development")
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  return routes.ask(request);
}
