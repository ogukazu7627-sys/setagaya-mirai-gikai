import { describe, expect, it } from "vitest";
import { withUniqueKeys } from "./with-unique-keys";

describe("withUniqueKeys", () => {
  it("中身の文字を key にして、順番を変えずに返す", () => {
    expect(withUniqueKeys(["高さ", "はじまり"], (item) => item)).toEqual([
      { key: "高さ", item: "高さ" },
      { key: "はじまり", item: "はじまり" },
    ]);
  });

  it("同じ文字が2回出たら、2つ目から番号を足して重ならないようにする", () => {
    const keys = withUniqueKeys(
      [{ name: "区" }, { name: "区議会" }, { name: "区" }, { name: "区" }],
      (item) => item.name
    ).map((entry) => entry.key);

    expect(keys).toEqual(["区", "区議会", "区#2", "区#3"]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("項目がなければ、空の配列を返す", () => {
    expect(withUniqueKeys([], String)).toEqual([]);
  });
});
