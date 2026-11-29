import "server-only";

import passages1 from "../komazawa/data/passages-1.json";
import passages2 from "../komazawa/data/passages-2.json";
import { KOMAZAWA_SEARCH, KOMAZAWA_TOPIC } from "../komazawa/topic";
import { createKnowledge } from "../shared/knowledge";
import type { Passage } from "../shared/types";

/**
 * 事案ごとの資料の本文と、その検索のための索引。
 * 本文は大きいので、サーバーだけが持つ（画面には、答えの根拠にした箇所だけを返す）。
 */
const KNOWLEDGE = {
  komazawa: createKnowledge(
    KOMAZAWA_TOPIC,
    // 本文は、整形ツールが扱える大きさ（1MiB まで）に分けて置いてある。
    [...passages1, ...passages2] as Passage[],
    KOMAZAWA_SEARCH
  ),
};

export type DocumentChatTopicKey = keyof typeof KNOWLEDGE;

export function documentChatKnowledge(key: DocumentChatTopicKey) {
  return KNOWLEDGE[key];
}
