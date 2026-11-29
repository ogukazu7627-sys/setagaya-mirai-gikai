"use client";

import { CHITOSE_KARASUYAMA_TOPIC } from "@/features/stance-dialogue/chitose-karasuyama/topic";
import { StanceDialoguePage } from "@/features/stance-dialogue/client/stance-dialogue-page";

// 見本では利用者の印を作らない。保存先は開発サーバーのメモリの中だけ。
const PREVIEW_ACTOR = {
  exists: async () => true,
  ensure: async () => undefined,
};

export default function StanceDialoguePreview() {
  return (
    <>
      <p className="mb-4 rounded-lg bg-mirai-surface-gray p-4 text-sm leading-7 text-mirai-text">
        AIもデータベースも使わない見本です。相手の返事には、材料の要旨がそのまま出ます（AIの返事が使えなかったときと同じ動き）。開発サーバーを止めると、内容は消えます。
      </p>
      <StanceDialoguePage
        topic={CHITOSE_KARASUYAMA_TOPIC}
        apiBasePath="/dev/api/stance-dialogue"
        actor={PREVIEW_ACTOR}
      />
    </>
  );
}
