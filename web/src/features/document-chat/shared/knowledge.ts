import {
  buildSearchIndex,
  expandQueries,
  findExactTermPassages,
  type SearchIndex,
  type SearchQuery,
  searchPassages,
} from "./search";
import { attachTableHeaders } from "./table-quote";
import type {
  DocumentChatSearchConfig,
  DocumentChatTopic,
  HistoryMessage,
  Passage,
} from "./types";

/** ひとつの事案の、資料の本文と検索の索引。 */
export type DocumentChatKnowledge = {
  topic: DocumentChatTopic;
  search: DocumentChatSearchConfig;
  index: SearchIndex;
  /** どの質問にも渡す箇所。 */
  pinned: Passage[];
};

/** 質問ごとに探して渡す箇所の数。 */
export const RETRIEVAL = {
  limit: 14,
  perDocumentLimit: 5,
  /** 質問の中のめずらしい言葉が、そのまま出てくる箇所。これは上の数とは別に足す。 */
  exactTerm: { maxPassagesPerTerm: 12, perTermLimit: 3, limit: 6 },
  /** 探し直しのとき、1回めの箇所から残す数と、新しく足す数。 */
  keepOnRetry: 6,
  addOnRetry: 10,
  /** 直前の質問も、弱く探す言葉に入れる（「それはいつ？」のような続きの質問のため）。 */
  previousQuestionWeight: 0.35,
  retryQueryWeight: 0.9,
} as const;

function isPinned(id: string, pinnedIds: readonly string[]) {
  return pinnedIds.some((pin) => id === pin || id.startsWith(`${pin}-`));
}

export function createKnowledge(
  topic: DocumentChatTopic,
  passages: readonly Passage[],
  search: DocumentChatSearchConfig
): DocumentChatKnowledge {
  const prepared = attachTableHeaders(passages, search.tableHeaders);
  return {
    topic,
    search,
    index: buildSearchIndex(prepared, topic.documents),
    pinned: prepared.filter((passage) =>
      isPinned(passage.id, search.pinnedPassageIds)
    ),
  };
}

export type Retrieved = {
  /** AIに渡す箇所（必ず渡す箇所＋探して見つけた箇所）。 */
  provided: Passage[];
  /** 質問に近かった順の、探して見つけた箇所。 */
  nearest: Passage[];
};

function questionQueries(
  question: string,
  history: readonly HistoryMessage[]
): SearchQuery[] {
  const previous = history.findLast((message) => message.role === "user");
  return [
    { text: question, weight: 1 },
    ...(previous
      ? [{ text: previous.text, weight: RETRIEVAL.previousQuestionWeight }]
      : []),
  ];
}

/**
 * めずらしい言葉がそのまま出てくる箇所を先に、そのあとに言葉の近い箇所を、重ならないように並べる。
 * めずらしい言葉は exactText（いまの質問や、探し直しの言葉）からだけ拾う。
 * 前の質問の言葉まで拾うと、話題が変わったあとも、前の話題の箇所が先頭に並んでしまう。
 */
function searchNearest(
  knowledge: DocumentChatKnowledge,
  queries: readonly SearchQuery[],
  exactText: string,
  exclude: ReadonlySet<string>,
  limit: number
): Passage[] {
  const exact = findExactTermPassages(knowledge.index, exactText, {
    ...RETRIEVAL.exactTerm,
    exclude,
  });
  const taken = new Set([...exclude, ...exact.map((passage) => passage.id)]);
  const near = searchPassages(
    knowledge.index,
    expandQueries(queries, knowledge.search.synonyms),
    { limit, perDocumentLimit: RETRIEVAL.perDocumentLimit, exclude: taken }
  ).map((item) => item.passage);
  return [...exact, ...near];
}

/** 質問に近い箇所を探す。 */
export function retrieve(
  knowledge: DocumentChatKnowledge,
  question: string,
  history: readonly HistoryMessage[]
): Retrieved {
  const pinnedIds = new Set(knowledge.pinned.map((passage) => passage.id));
  const nearest = searchNearest(
    knowledge,
    questionQueries(question, history),
    question,
    pinnedIds,
    RETRIEVAL.limit
  );
  return { provided: [...knowledge.pinned, ...nearest], nearest };
}

/** AIが「別の言葉で探したい」と返したときの、探し直し。 */
export function retrieveAgain(
  knowledge: DocumentChatKnowledge,
  first: Retrieved,
  searchQueries: readonly string[]
): Retrieved {
  const kept = first.nearest.slice(0, RETRIEVAL.keepOnRetry);
  const exclude = new Set(
    [...knowledge.pinned, ...kept].map((passage) => passage.id)
  );
  const queries = searchQueries
    .map((text) => text.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 3)
    .map((text) => ({ text, weight: RETRIEVAL.retryQueryWeight }));
  const added = searchNearest(
    knowledge,
    queries,
    queries.map((query) => query.text).join("\n"),
    exclude,
    RETRIEVAL.addOnRetry
  );
  return {
    provided: [...knowledge.pinned, ...added, ...kept],
    nearest: [...added, ...kept],
  };
}
