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
