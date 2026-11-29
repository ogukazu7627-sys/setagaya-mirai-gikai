"use client";

import { DocumentChatPage } from "@/features/document-chat/client/document-chat-page";
import { KOMAZAWA_TOPIC } from "@/features/document-chat/komazawa/topic";

// 見本では利用者の印を作らない。
const PREVIEW_ACTOR = { ensure: async () => undefined };

export default function DocumentChatPreview() {
  return (
    // 見本の枠の余白を打ち消して、本物のページと同じ幅で見られるようにする。
    <div className="-m-4 md:-m-8">
      <p className="bg-mirai-surface-gray px-4 py-2 text-xs leading-6 text-mirai-text-secondary">
        AIを使わない見本です。答えのかわりに、質問にいちばん近い資料の箇所の文が、引用つきで出ます（資料を探す部分と、答えを確かめる部分は本物）。「賛成」と入れると意見を断る返事、「天気」と入れると関係のない質問への返事、「止める」と入れると検査で止めたときの返事になります。
      </p>
      <DocumentChatPage
        topic={KOMAZAWA_TOPIC}
        apiPath="/dev/api/document-chat"
        actor={PREVIEW_ACTOR}
      />
    </div>
  );
}
