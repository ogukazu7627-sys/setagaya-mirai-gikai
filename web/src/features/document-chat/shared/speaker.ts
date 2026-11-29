import type { Passage, SourceDocument } from "./types";

export const SPEAKERS = {
  ward: "区の説明・考え",
  owner: "所有者の説明・考え",
  participants: "参加者（周辺住民など）の意見・質問",
  expert: "専門家のコメント",
} as const;

/**
 * その箇所が、だれの言葉か。
 * 資料の中の印（「世田谷区の考え方」「所有者の考え方」「ご意見及びご質問」など）から決める。
 * 印が無い箇所は、決めつけずに空を返す。
 */
export function speakerOf(passage: Passage, doc?: SourceDocument) {
  const { role } = passage;
  if (role.includes("所有者")) return SPEAKERS.owner;
  if (/世田谷区|区の考え|【区】/.test(role)) return SPEAKERS.ward;
  if (/ご意見|ご質問|参加者|住民/.test(role)) return SPEAKERS.participants;
  if (doc?.kind === "expert") return SPEAKERS.expert;
  return "";
}
