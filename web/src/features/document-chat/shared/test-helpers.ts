import type { Passage, SourceDocument } from "./types";

/** テスト用の資料。中身は、区の資料に実際に出てくる言い回しをまねた作りものの文。 */
export function testDocument(
  overrides: Partial<SourceDocument> = {}
): SourceDocument {
  return {
    id: "d1",
    title: "第5回意見交換会（令和8年11月15日・16日）配布資料",
    period: "令和8年11月",
    sortKey: "2026-11-15",
    kind: "handout",
    url: "https://example.com/d1.pdf",
    pageUrl: "https://example.com/",
    pages: 10,
    note: "",
    isPdf: true,
    ...overrides,
  };
}

export function testPassage(overrides: Partial<Passage> = {}): Passage {
  return {
    id: "d1-p1",
    docId: "d1",
    page: 1,
    context: "",
    role: "",
    text: "・壁面の位置の制限を2.5mから15mに強化",
    fromImage: false,
    ...overrides,
  };
}

/** 文の中で、その言葉がある位置。 */
export function spanOf(text: string, words: string) {
  const start = text.indexOf(words);
  if (start < 0) throw new Error(`「${words}」が文に無い`);
  return { start, end: start + words.length };
}

/** テスト用の表の行。区の資料の「建物等のルール」の表をまねた作りもの。 */
export const TABLE_ROWS = {
  header: "地区の区分 | （仮称）旧林愛作邸地区 | （仮称）集合住宅地区",
  /** 2つの地区のセルが結合されている行（セルの数が見出しと違う）。 */
  ratio: "②建築物の容積率の最高限度 | ・現在の制限のまま（150%）〔両地区共通〕",
  height:
    "⑦建築物等の高さの最高限度 絶対高さ制限 | ・現在の制限のまま（10m） | ・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m",
  /** 表が次の箇所に続いたときの、続きの行。 */
  land: "⑥土地の利用に関する事項 | ・既存樹木を保全する | ・既存樹木の保全に努める",
  /** 列の数が同じ、別の表の見出しの行。 */
  otherHeader: "項目 | 現行 | 変更後",
} as const;

/** 見出しの行のある表の箇所。 */
export function testTablePassage(overrides: Partial<Passage> = {}): Passage {
  return testPassage({
    id: "d1-p1-3",
    text: [
      "建物等のルール",
      "名称 | 駒沢一丁目1番地区",
      TABLE_ROWS.header,
      TABLE_ROWS.ratio,
      TABLE_ROWS.height,
    ].join("\n"),
    tableHeaders: [TABLE_ROWS.header],
    ...overrides,
  });
}

/** 表が前の箇所から続いていて、見出しの行が本文に無い箇所。 */
export function testContinuedTablePassage(
  overrides: Partial<Passage> = {}
): Passage {
  return testPassage({
    id: "d1-p1-4",
    text: TABLE_ROWS.land,
    tableHeaders: [TABLE_ROWS.header],
    ...overrides,
  });
}
