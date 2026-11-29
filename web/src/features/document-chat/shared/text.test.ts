import { describe, expect, it } from "vitest";
import {
  containsQuote,
  eraVariants,
  findQuote,
  foldWidth,
  normalizeForMatch,
} from "./text";

describe("foldWidth", () => {
  it("全角の英数字を半角の小文字にする", () => {
    expect(foldWidth("２５ｍ（ＡＢＣ）１０％")).toBe("25m（abc）10%");
  });

  it("数字にはさまれた全角の点は、小数点にする", () => {
    expect(foldWidth("２．５ｍ。１．はじめに")).toBe("2.5m。1．はじめに");
  });
});

describe("normalizeForMatch", () => {
  it("空白・改行・かっこ・句読点の違いを見ない", () => {
    expect(normalizeForMatch("「旧林愛作邸」の\n現位置保存、")).toBe(
      normalizeForMatch("旧林愛作邸の現位置保存")
    );
  });

  it("小数点は残し、文の終わりの点は見ない", () => {
    expect(normalizeForMatch("2.5mから15m。")).toBe("2.5mから15m");
    expect(normalizeForMatch("２．５ｍ")).toBe("2.5m");
    expect(normalizeForMatch("1.計画")).toBe("1計画");
  });

  it("けた区切りのコンマは見ない", () => {
    expect(normalizeForMatch("1,000人")).toBe(normalizeForMatch("1000人"));
  });
});

describe("containsQuote", () => {
  const passage =
    "・壁面の位置の制限を2.5mから15mに強化\n※第4回で示された所有者案を確認し確保できる距離を設定";

  it("資料にそのままある文を認める", () => {
    expect(containsQuote(passage, "壁面の位置の制限を2.5mから15mに強化")).toBe(
      true
    );
  });

  it("行をまたぐ引用も、文字が同じなら認める", () => {
    expect(
      containsQuote(passage, "15mに強化 ※第4回で示された所有者案を確認")
    ).toBe(true);
  });

  it("表の区切り（|）を落とした引用も、文字が同じなら認める", () => {
    const row =
      "絶対高さ制限 | 【維持】現在の制限のまま（10m） | 【要件付き緩和】7つの要件に適合する場合は25m";
    expect(
      containsQuote(
        row,
        "現在の制限のまま（10m）【要件付き緩和】7つの要件に適合する場合は25m"
      )
    ).toBe(true);
    expect(
      containsQuote(
        row,
        "現在の制限のまま（10m）｜7つの要件に適合する場合は20m"
      )
    ).toBe(false);
  });

  it("数字がちがう引用は認めない", () => {
    expect(containsQuote(passage, "壁面の位置の制限を2.5mから10mに強化")).toBe(
      false
    );
    expect(containsQuote(passage, "壁面の位置の制限を25mから15mに強化")).toBe(
      false
    );
  });

  it("言いかえた引用は認めない", () => {
    expect(containsQuote(passage, "壁面の後退を15mに強める")).toBe(false);
  });

  it("中身のない引用は認めない", () => {
    expect(containsQuote(passage, "「」、。")).toBe(false);
  });
});

describe("findQuote", () => {
  it("資料の側の文を、そのまま切り出して返す", () => {
    const passage = "・「旧林愛作邸」の現位置での\n保存・活用を図る。";
    expect(findQuote(passage, "旧林愛作邸の現位置での保存活用を図る")).toBe(
      "旧林愛作邸」の現位置での 保存・活用を図る"
    );
  });

  it("小数点をふくむ文でも、切り出す位置がずれない", () => {
    const passage = "1．壁面の位置の制限を、2.5mから15mに強化する。";
    expect(findQuote(passage, "制限を2.5mから15mに強化")).toBe(
      "制限を、2.5mから15mに強化"
    );
  });

  it("資料にない文には null を返す", () => {
    expect(findQuote("高さの最高限度は10m", "高さの最高限度は25m")).toBeNull();
  });
});

describe("eraVariants", () => {
  it("和暦の年に西暦を添える", () => {
    expect(eraVariants("令和８年11月、平成27年")).toBe("2026年 2015年");
  });

  it("年号の変わり目を、正しい年号にする", () => {
    expect(eraVariants("2019年")).toBe("令和1年");
    expect(eraVariants("2018年")).toBe("平成30年");
    expect(eraVariants("1989年")).toBe("平成1年");
    expect(eraVariants("1988年")).toBe("");
  });

  it("西暦の年に和暦を添える", () => {
    expect(eraVariants("2026年と2015年")).toBe("令和8年 平成27年");
  });
});
