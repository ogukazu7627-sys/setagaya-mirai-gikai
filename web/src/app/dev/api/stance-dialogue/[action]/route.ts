import { NextResponse } from "next/server";
import { CHITOSE_KARASUYAMA_TOPIC } from "@/features/stance-dialogue/chitose-karasuyama/topic";
import { createStanceDialogueRoutes } from "@/features/stance-dialogue/server/create-routes";
import { createMemoryRepository } from "@/features/stance-dialogue/server/memory-repository";

/**
 * 開発用の見本ページのための API。AIもデータベースも使わない。
 * /dev 以下は、本番ではミドルウェアが 404 にする。
 */
const store = createMemoryRepository();

const routes = createStanceDialogueRoutes(CHITOSE_KARASUYAMA_TOPIC, {
  getUser: async () => ({ id: "dev-preview-user" }),
  checkBudgets: async () => undefined,
  isBudgetError: () => false,
  registerTelemetry: async () => undefined,
  // 根拠のない返事を返して、材料の要旨に置きかわる動きをそのまま見せる。
  generateTurn: async () => ({
    disposition: "reply",
    acknowledgement: "",
    point: "",
    sourceIds: [],
    question: "",
    quickReplies: [],
  }),
  generateCard: async () => {
    throw new Error("preview has no model");
  },
  repository: store.repository,
  newId: store.uuid,
});

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> }
) {
  if (process.env.NODE_ENV !== "development")
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { action } = await context.params;
  if (
    action !== "session" &&
    action !== "turn" &&
    action !== "card" &&
    action !== "complete"
  )
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  return routes[action](request);
}
