import type { Metadata } from "next";
import { DocumentChatPage } from "@/features/document-chat/client/document-chat-page";
import { KOMAZAWA_TOPIC } from "@/features/document-chat/komazawa/topic";

const title = "駒沢一丁目1番地区（旧林愛作邸）の街づくりを、区の資料にきく";
const description =
  "フランク・ロイド・ライトが設計した旧林愛作邸と、そのまわりの土地の街づくりについて、世田谷区が公開している資料だけをもとに答えるAIです。答えには、資料の引用とページが付きます。";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  // 案内を始めるまでは、検索に載せない。
  robots: { index: false, follow: false },
};

export default function KomazawaDocumentChatPage() {
  return (
    <DocumentChatPage topic={KOMAZAWA_TOPIC} apiPath="/api/ask/komazawa" />
  );
}
