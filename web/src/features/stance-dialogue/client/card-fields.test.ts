import { describe, expect, it } from "vitest";
import { CARD_FIELD_ORDER, cardFieldLabels, cardFieldWho } from "./card-fields";

describe("cardFieldLabels", () => {
  it("歩み寄る案を作ったときは、折衷案の欄として見せる", () => {
    expect(cardFieldLabels(false).proposal).toBe("私の折衷案");
  });

  it("歩み寄れないを選んだときは、理由の欄として見せる", () => {
    expect(cardFieldLabels(true).proposal).toBe("いまは歩み寄れない理由");
  });

  it("並べる順のすべての項目に、見出しがある", () => {
    const labels = cardFieldLabels(false);
    expect(CARD_FIELD_ORDER.map((key) => labels[key].length > 0)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});

describe("cardFieldWho", () => {
  it("出発点の欄には、自分の側の顔を添える", () => {
    expect(cardFieldWho("startingPoint", "against")).toBe("against");
    expect(cardFieldWho("startingPoint", "for")).toBe("for");
  });

  it("もっともだと思ったことの欄には、向こう側の顔を添える", () => {
    expect(cardFieldWho("understood", "against")).toBe("for");
    expect(cardFieldWho("understood", "for")).toBe("against");
  });

  it("折衷案の欄には、まとめ役の顔を添える", () => {
    expect(cardFieldWho("proposal", "for")).toBe("bridge");
  });

  it("残る問いの欄には、顔を添えない", () => {
    expect(cardFieldWho("openQuestion", "for")).toBeNull();
  });
});
