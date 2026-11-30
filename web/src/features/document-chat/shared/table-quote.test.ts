import { describe, expect, it } from "vitest";
import {
  attachTableHeaders,
  carriedHeaderRows,
  hasHeader,
  joinCells,
  leadingRowCells,
  quotedCells,
  withoutCellBreaks,
} from "./table-quote";
import {
  spanOf,
  TABLE_ROWS,
  testPassage,
  testTablePassage,
} from "./test-helpers";
import type { Passage } from "./types";

const rules = testTablePassage();
/** 表が前の箇所から続いていて、見出しの行が本文に無い箇所。 */
const continued = testPassage({
  id: "d1-p1-4",
  text: TABLE_ROWS.land,
  tableHeaders: [TABLE_ROWS.header],
});

const cellsOf = (passage: Passage, words: string, limit = 240) =>
  quotedCells(passage, spanOf(passage.text, words), limit);
const headersOf = (passage: Passage, words: string) =>
  cellsOf(passage, words)?.map((cell) => cell.header);

describe("withoutCellBreaks", () => {
  it("セルの区切りを、全角の空白にする", () => {
    expect(withoutCellBreaks("令和3年 | 住友不動産株式会社が取得")).toBe(
      "令和3年　住友不動産株式会社が取得"
    );
  });

  it("行の頭の区切りは、空白を残さない", () => {
    expect(withoutCellBreaks("| 1日目 | 2日目")).toBe("1日目　2日目");
  });
});

describe("joinCells・hasHeader", () => {
  const cells = [
    { header: "", text: "参加人数" },
    { header: "1日目", text: "15名" },
  ];

  it("セルの文を、全角の空白でつなぐ", () => {
    expect(joinCells(cells)).toBe("参加人数　15名");
  });

  it("見出しが1つでも付いていれば true", () => {
    expect(hasHeader(cells)).toBe(true);
    expect(hasHeader([{ header: "", text: "参加人数" }])).toBe(false);
  });
});

describe("attachTableHeaders", () => {
  const plain = testPassage({ id: "d1-p1-3" });
  const other = testPassage({ id: "d1-p2" });
  const header = { row: TABLE_ROWS.header, passageIds: ["d1-p1-3"] };

  it("一覧にある箇所に、見出しの行を付ける", () => {
    expect(
      attachTableHeaders([plain, other], [header])[0].tableHeaders
    ).toEqual([TABLE_ROWS.header]);
  });

  it("一覧にない箇所は、そのまま返す", () => {
    expect(attachTableHeaders([plain, other], [header])[1]).toBe(other);
  });

  it("1つの箇所に、2つの表の見出しを付けられる", () => {
    const second = { row: "名称 | 所在州及び建築年", passageIds: ["d1-p1-3"] };
    expect(
      attachTableHeaders([plain], [header, second])[0].tableHeaders
    ).toEqual([TABLE_ROWS.header, second.row]);
  });

  it("もとの箇所は書きかえない", () => {
    attachTableHeaders([plain], [header]);
    expect(plain.tableHeaders).toBeUndefined();
  });
});

describe("carriedHeaderRows（前の箇所から続く表の見出し）", () => {
  it("表の行から始まり、見出しの行が本文に無ければ、その見出しの行を返す", () => {
    expect(carriedHeaderRows(continued)).toEqual([TABLE_ROWS.header]);
  });

  it("見出しの行が本文にあれば、空", () => {
    const whole = testPassage({
      text: [TABLE_ROWS.header, TABLE_ROWS.height].join("\n"),
      tableHeaders: [TABLE_ROWS.header],
    });
    expect(carriedHeaderRows(whole)).toEqual([]);
  });

  it("表の行から始まっていない箇所は、空（続きの表は無い）", () => {
    const later = testPassage({
      text: ["土地の使い方について", TABLE_ROWS.land].join("\n"),
      tableHeaders: [TABLE_ROWS.header],
    });
    expect(carriedHeaderRows(later)).toEqual([]);
  });

  it("見出しの一覧が無い箇所は、空", () => {
    expect(carriedHeaderRows(testPassage({ text: TABLE_ROWS.land }))).toEqual(
      []
    );
  });
});

describe("quotedCells（表の行か）", () => {
  it("表でない行の引用は、null", () => {
    expect(cellsOf(rules, "建物等のルール")).toBeNull();
  });

  it("2つの行にまたがる引用は、null", () => {
    const across = {
      start: spanOf(rules.text, "②建築物").start,
      end: rules.text.length,
    };
    expect(quotedCells(rules, across, 240)).toBeNull();
  });

  it("注記だけの行は、見せるセルが残らないので null", () => {
    const notes = testPassage({ text: "〔図〕 | 〔凡例〕" });
    expect(
      quotedCells(notes, { start: 0, end: notes.text.length }, 240)
    ).toBeNull();
  });
});

describe("quotedCells（見せる範囲）", () => {
  const textsOf = (words: string, limit?: number) =>
    cellsOf(rules, words, limit)?.map((cell) => cell.text);

  it("セルの一部だけを引用しても、短い行は行ぜんたいを見せる", () => {
    expect(textsOf("別表に示す要件に適合する場合は、25m")).toEqual([
      "⑦建築物等の高さの最高限度 絶対高さ制限",
      "・現在の制限のまま（10m）",
      "・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m",
    ]);
  });

  it("セルの中の注記は、取りのぞく", () => {
    expect(textsOf("現在の制限のまま（150%）")).toEqual([
      "②建築物の容積率の最高限度",
      "・現在の制限のまま（150%）",
    ]);
  });

  it("行が長いときは、引用がかかるセルだけを見せる", () => {
    // 行ぜんたいは、セルの間の空白を入れて 74 字。引用がかかる3つめのセルは 38 字。
    expect(textsOf("別表に示す要件", 73)).toEqual([
      "・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m",
    ]);
    expect(textsOf("別表に示す要件", 38)).toHaveLength(1);
  });

  it("行ぜんたいが上限ちょうどなら、行ぜんたいを見せる", () => {
    expect(textsOf("別表に示す要件", 74)).toHaveLength(3);
  });

  it("セルも長いときは、AIが示した所だけを見せ、続きがあれば「…」を付ける", () => {
    expect(textsOf("基本は、現在の制限のまま", 20)).toEqual([
      "基本は、現在の制限のまま…",
    ]);
  });

  it("セルの終わりまで引用していれば、「…」は付けない", () => {
    expect(textsOf("適合する場合は、25m", 20)).toEqual(["適合する場合は、25m"]);
  });

  it("セルの続きが注記だけなら、「…」は付けない", () => {
    expect(textsOf("現在の制限のまま（150%）", 10)).toEqual([
      "現在の制限のまま（150%）",
    ]);
  });

  it("セルをまたぐ長い引用は、セルごとに分けて見せる", () => {
    expect(textsOf("現在の制限のまま（10m） | ・基本は、現在", 20)).toEqual([
      "現在の制限のまま（10m）",
      "・基本は、現在…",
    ]);
  });

  it("空のセルは見せない", () => {
    const days = testPassage({ text: "| 1日目：11月7日 | 2日目：11月8日" });
    expect(cellsOf(days, "1日目：11月7日")).toEqual([
      { header: "", text: "1日目：11月7日" },
      { header: "", text: "2日目：11月8日" },
    ]);
  });
});

describe("quotedCells（列の見出し）", () => {
  it("2列めから先のセルに、同じ列の見出しを添える（先頭のセルは行の名前なので、添えない）", () => {
    expect(cellsOf(rules, "現在の制限のまま（10m）")).toEqual([
      { header: "", text: "⑦建築物等の高さの最高限度 絶対高さ制限" },
      { header: "（仮称）旧林愛作邸地区", text: "・現在の制限のまま（10m）" },
      {
        header: "（仮称）集合住宅地区",
        text: "・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m",
      },
    ]);
  });

  it("行の一部だけを見せるときも、見せるセルに、その列の見出しを添える", () => {
    expect(cellsOf(rules, "別表に示す要件", 40)?.[0].header).toBe(
      "（仮称）集合住宅地区"
    );
  });

  it("見出しの行そのものには、見出しを添えない", () => {
    expect(headersOf(rules, "（仮称）集合住宅地区")).toEqual(["", "", ""]);
  });

  it("見出しの行より前の行には、見出しを添えない", () => {
    const before = testPassage({
      text: ["用途 | 住宅 | 店舗", TABLE_ROWS.header].join("\n"),
      tableHeaders: [TABLE_ROWS.header],
    });
    expect(headersOf(before, "住宅")).toEqual(["", "", ""]);
  });

  it("セルの数が見出しと違う行（結合されたセル）には、見出しを添えない", () => {
    expect(headersOf(rules, "現在の制限のまま（150%）")).toEqual(["", ""]);
  });

  it("見出しの行が箇所に無ければ（前の箇所から続く表）、どの行にも添える", () => {
    expect(headersOf(continued, "既存樹木の保全に努める")).toEqual([
      "",
      "（仮称）旧林愛作邸地区",
      "（仮称）集合住宅地区",
    ]);
  });

  it("見出しの一覧が無い箇所では、どのセルにも添えない", () => {
    const plain = testPassage({ text: TABLE_ROWS.height });
    expect(headersOf(plain, "現在の制限のまま（10m）")).toEqual(["", "", ""]);
  });

  it("列の数が同じ見出しが2つある箇所では、すぐ上の表の見出しを選ぶ", () => {
    const first = "項目 | 現行 | 変更後";
    const two = testPassage({
      text: [
        first,
        "容積率 | 150% | 200%",
        "次の表",
        TABLE_ROWS.header,
        TABLE_ROWS.height,
      ].join("\n"),
      // 設定に書いた順には、よらない。
      tableHeaders: [first, TABLE_ROWS.header],
    });
    expect(headersOf(two, "現在の制限のまま（10m）")).toEqual([
      "",
      "（仮称）旧林愛作邸地区",
      "（仮称）集合住宅地区",
    ]);
    expect(headersOf(two, "200%")).toEqual(["", "現行", "変更後"]);
  });

  it("表でない行をはさんだ先の見出しは、別の表のものなので添えない", () => {
    const apart = testPassage({
      text: [
        TABLE_ROWS.header,
        TABLE_ROWS.height,
        "問合せ先",
        "街づくり課 | 赤堀 | 03-0000-0000",
      ].join("\n"),
      tableHeaders: [TABLE_ROWS.header],
    });
    expect(headersOf(apart, "03-0000-0000")).toEqual(["", "", ""]);
  });

  it("箇所の頭から続いていない表には、前の箇所の見出しを添えない", () => {
    const later = testPassage({
      text: ["問合せ先", "街づくり課 | 赤堀 | 03-0000-0000"].join("\n"),
      tableHeaders: [TABLE_ROWS.header],
    });
    expect(headersOf(later, "03-0000-0000")).toEqual(["", "", ""]);
  });

  it("前の箇所から続く表の見出しが、同じ列の数で2つあれば、どちらも添えない", () => {
    const unsure = testPassage({
      text: TABLE_ROWS.land,
      tableHeaders: [TABLE_ROWS.header, "項目 | 現行 | 変更後"],
    });
    expect(headersOf(unsure, "既存樹木の保全に努める")).toEqual(["", "", ""]);
  });

  it("列の数が違う見出しが2つある箇所では、セルの数が合う見出しを選ぶ", () => {
    const second = "名称 | 所在州及び建築年";
    const two = testPassage({
      text: TABLE_ROWS.land,
      tableHeaders: [second, TABLE_ROWS.header],
    });
    expect(headersOf(two, "既存樹木の保全に努める")).toEqual([
      "",
      "（仮称）旧林愛作邸地区",
      "（仮称）集合住宅地区",
    ]);
  });

  it("先頭のセルが空の見出しでも、列がずれない", () => {
    const header = "| 1日目：11月7日 | 2日目：11月8日";
    const days = testPassage({
      text: `${header}\n参加人数 | 15名 | 18名`,
      tableHeaders: [header],
    });
    expect(cellsOf(days, "18名")).toEqual([
      { header: "", text: "参加人数" },
      { header: "1日目：11月7日", text: "15名" },
      { header: "2日目：11月8日", text: "18名" },
    ]);
  });
});

describe("leadingRowCells（箇所の頭の行）", () => {
  it("1行めが、列の見出しの分かる表の行なら、その行のセルを返す", () => {
    expect(leadingRowCells(continued, 240)).toEqual([
      { header: "", text: "⑥土地の利用に関する事項" },
      { header: "（仮称）旧林愛作邸地区", text: "・既存樹木を保全する" },
      { header: "（仮称）集合住宅地区", text: "・既存樹木の保全に努める" },
    ]);
  });

  it("1行めが表の行でなければ、null", () => {
    expect(leadingRowCells(rules, 240)).toBeNull();
  });

  it("1行めの列の見出しが分からなければ、null", () => {
    expect(
      leadingRowCells({ ...continued, tableHeaders: undefined }, 240)
    ).toBeNull();
  });

  it("1行めが長すぎれば、null", () => {
    expect(leadingRowCells(continued, 20)).toBeNull();
  });
});
