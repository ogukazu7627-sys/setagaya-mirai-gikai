import type { Metadata } from "next";
import { CHITOSE_KARASUYAMA_TOPIC } from "@/features/stance-dialogue/chitose-karasuyama/topic";
import { StanceDialoguePage } from "@/features/stance-dialogue/client/stance-dialogue-page";

const title = "自分と違った意見の人と話してみよう：千歳烏山駅前の140mの計画";
const description =
  "千歳烏山駅前の再開発ビルの計画について、賛成か反対かを選び、あえて逆の立場のAIと討論して、歩み寄れる点を探します。";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  // 案内を始めるまでは、検索に載せない。
  robots: { index: false, follow: false },
};

export default function ChitoseKarasuyamaDialoguePage() {
  return (
    <StanceDialoguePage
      topic={CHITOSE_KARASUYAMA_TOPIC}
      apiBasePath="/api/dialogue/chitose-karasuyama"
    />
  );
}
