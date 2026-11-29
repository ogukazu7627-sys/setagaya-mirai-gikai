import { describe, expect, it } from "vitest";
import { contentPairs, termOverlap } from "./term-overlap";

describe("contentPairs", () => {
  it("漢字やカタカナをふくむ2字の組を拾い、ひらがなだけの組は拾わない", () => {
    expect(contentPairs("高さの制限です")).toEqual([
      "高さ",
      "の制",
      "制限",
      "限で",
    ]);
  });

  it("句読点や数字をまたいだ組は作らない", () => {
    expect(contentPairs("道路、25m公園")).toEqual(["道路", "公園"]);
  });
});

describe("termOverlap", () => {
  const ground = [
    "現時点では、住戸数は400戸程度、居住人口は1，000人程度になると想定しています。",
  ];
  const share = (sentence: string) => {
    const { total, covered } = termOverlap(sentence, ground);
    return covered / total;
  };

  it("資料の言葉で書いた文は、重なりが大きい", () => {
    expect(
      share(
        "所有者は、住戸数は400戸程度、居住人口は1,000人程度と想定しています。"
      )
    ).toBeGreaterThan(0.8);
  });

  it("資料に無い話は、重なりが小さい", () => {
    expect(
      share("マンションの販売価格は1億円を超える見込みです。")
    ).toBeLessThan(0.3);
  });

  it("出どころや段階を伝える決まった言い回しは、資料に無くても重なりに数える", () => {
    expect(
      share("これは案の段階で、決まったものではありません。")
    ).toBeGreaterThan(0.8);
  });
});
