import { describe, expect, it } from "vitest";
import { CARD_FIELD_ORDER, cardFieldLabels } from "./card-fields";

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
