import { foldWidth } from "./text";
import type { DocumentChatSynonym, Passage, SourceDocument } from "./types";

/**
 * 資料の箇所を、質問の言葉で探す。
 *
 * 日本語は単語の切れ目がないので、文字を2字ずつの組（「高さ」「さ制」「制限」…）にして数える。
 * よく出る組（助詞など）は軽く、めずらしい組は重く見る（BM25）。
 * AIも外のサービスも使わないので、同じ質問には必ず同じ箇所が返る。
 */

const K1 = 1.2;
const B = 0.6;
/** 新しい資料を、古い資料より少しだけ上にする（最大でこの割合）。 */
const RECENCY_BOOST = 0.25;

/**
 * ひらがなだけの組（「です」「ます」「につ」など）は、ほとんどが助詞や語尾。
 * 質問の側では軽く数える（「みどり」のような言葉もあるので、0にはしない）。
 */
const HIRAGANA_ONLY_WEIGHT = 0.2;
const HIRAGANA_ONLY = /^[\p{Script=Hiragana}ー]+$/u;
/** ひらがなをはさまずに続く、漢字・カタカナ・英数字のかたまり（「深沢ハウス」「住戸数」など）。 */
const SOLID_TERM = /[\p{Script=Han}\p{Script=Katakana}ー々a-z0-9]{2,}/gu;

const WORD_CHAR =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々〆]/u;
const ALNUM_RUN = /[a-z0-9.%㎡]+/y;

/** 文を、探すための小さな単位に分ける。英数字はひとかたまり、かな漢字は2字ずつ。 */
export function tokenize(text: string): string[] {
  // 「1,000人」の数字が「1」と「000」に割れないよう、けた区切りのコンマは先に外す。
  const folded = foldWidth(text).replace(/(?<=\d)[,，](?=\d)/g, "");
  const tokens: string[] = [];
  let previous = "";
  let index = 0;
  while (index < folded.length) {
    ALNUM_RUN.lastIndex = index;
    const run = ALNUM_RUN.exec(folded);
    if (run) {
      const word = run[0].replace(/^\.+|\.+$/g, "");
      if (word) tokens.push(word);
      previous = "";
      index += run[0].length;
      continue;
    }
    const char = folded[index];
    if (WORD_CHAR.test(char)) {
      if (previous) tokens.push(previous + char);
      previous = char;
    } else {
      previous = "";
    }
    index += 1;
  }
  return tokens;
}

type IndexedPassage = {
  passage: Passage;
  /** 見出しと本文を、表記をそろえてつないだもの。言葉がそのまま出てくるかを調べるのに使う。 */
  folded: string;
  length: number;
  counts: Map<string, number>;
  boost: number;
};

export type SearchIndex = {
  entries: IndexedPassage[];
  documentFrequency: Map<string, number>;
  averageLength: number;
  byId: Map<string, Passage>;
};

export function buildSearchIndex(
  passages: readonly Passage[],
  documents: readonly SourceDocument[]
): SearchIndex {
  const keys = [...new Set(documents.map((doc) => doc.sortKey))].sort();
  const recency = new Map(
    documents.map((doc) => [
      doc.id,
      keys.length > 1 ? keys.indexOf(doc.sortKey) / (keys.length - 1) : 0,
    ])
  );
  const documentFrequency = new Map<string, number>();
  const entries = passages.map((passage) => {
    const source = `${passage.context}\n${passage.text}`;
    const tokens = tokenize(source);
    const counts = new Map<string, number>();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    for (const token of counts.keys())
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    return {
      passage,
      folded: foldWidth(source),
      length: tokens.length,
      counts,
      boost: 1 + RECENCY_BOOST * (recency.get(passage.docId) ?? 0),
    };
  });
  const total = entries.reduce((sum, entry) => sum + entry.length, 0);
  return {
    entries,
    documentFrequency,
    averageLength: entries.length > 0 ? total / entries.length : 0,
    byId: new Map(passages.map((passage) => [passage.id, passage])),
  };
}

export type SearchQuery = { text: string; weight: number };

export type ScoredPassage = { passage: Passage; score: number };

/** 言いかえで足した言葉の重み。質問そのものの言葉より、少しだけ軽くする。 */
const SYNONYM_WEIGHT = 0.8;

/** 質問に、資料に出てくる言い方を足す（「タワマン」→「集合住宅 高さ」など）。 */
export function expandQueries(
  queries: readonly SearchQuery[],
  synonyms: readonly DocumentChatSynonym[]
): SearchQuery[] {
  const expanded = [...queries];
  for (const query of queries) {
    const folded = foldWidth(query.text);
    for (const synonym of synonyms) {
      if (synonym.when.some((word) => folded.includes(foldWidth(word))))
        expanded.push({
          text: synonym.add,
          weight: query.weight * SYNONYM_WEIGHT,
        });
    }
  }
  return expanded;
}

export function searchPassages(
  index: SearchIndex,
  queries: readonly SearchQuery[],
  options: {
    limit: number;
    perDocumentLimit: number;
    exclude?: ReadonlySet<string>;
  }
): ScoredPassage[] {
  const weights = new Map<string, number>();
  for (const query of queries)
    for (const token of new Set(tokenize(query.text))) {
      const weight =
        query.weight * (HIRAGANA_ONLY.test(token) ? HIRAGANA_ONLY_WEIGHT : 1);
      weights.set(token, Math.max(weights.get(token) ?? 0, weight));
    }
  if (weights.size === 0) return [];

  const count = index.entries.length;
  const scored: ScoredPassage[] = [];
  for (const entry of index.entries) {
    if (options.exclude?.has(entry.passage.id)) continue;
    let score = 0;
    for (const [token, weight] of weights) {
      const frequency = entry.counts.get(token);
      if (!frequency) continue;
      const containing = index.documentFrequency.get(token) ?? 0;
      const idf = Math.log(1 + (count - containing + 0.5) / (containing + 0.5));
      const norm =
        frequency +
        K1 * (1 - B + (B * entry.length) / (index.averageLength || 1));
      score += weight * idf * ((frequency * (K1 + 1)) / norm);
    }
    if (score > 0)
      scored.push({ passage: entry.passage, score: score * entry.boost });
  }
  scored.sort(
    (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id)
  );

  const perDocument = new Map<string, number>();
  const picked: ScoredPassage[] = [];
  for (const item of scored) {
    const used = perDocument.get(item.passage.docId) ?? 0;
    if (used >= options.perDocumentLimit) continue;
    perDocument.set(item.passage.docId, used + 1);
    picked.push(item);
    if (picked.length >= options.limit) break;
  }
  return picked;
}

/**
 * 質問に出てくる言葉のうち、資料の中でめずらしいもの（地名や建物の名前など）が、
 * そのままの形で出てくる箇所を探す。
 *
 * 2字ずつの組で数える探し方だけだと、ほかのよくある言葉に押されて、
 * 「その名前が出てくる箇所」が上位に入らないことがある。
 * そうなると、資料に書いてあるのに「資料に無い」と答えてしまうので、別に拾う。
 */
export function findExactTermPassages(
  index: SearchIndex,
  text: string,
  options: {
    /** これより多くの箇所に出てくる言葉は、めずらしくないので対象にしない。 */
    maxPassagesPerTerm: number;
    perTermLimit: number;
    limit: number;
    exclude?: ReadonlySet<string>;
  }
): Passage[] {
  const terms = [...new Set(foldWidth(text).match(SOLID_TERM) ?? [])].sort(
    (a, b) => b.length - a.length || a.localeCompare(b)
  );
  const picked = new Map<string, Passage>();
  for (const term of terms) {
    const hits = index.entries.filter(
      (entry) =>
        !options.exclude?.has(entry.passage.id) && entry.folded.includes(term)
    );
    if (hits.length === 0 || hits.length > options.maxPassagesPerTerm) continue;
    // 同じ言葉が出てくる箇所が複数あれば、新しい資料を先にする。
    hits.sort(
      (a, b) => b.boost - a.boost || a.passage.id.localeCompare(b.passage.id)
    );
    for (const hit of hits.slice(0, options.perTermLimit)) {
      if (picked.size >= options.limit) break;
      picked.set(hit.passage.id, hit.passage);
    }
  }
  return [...picked.values()];
}
