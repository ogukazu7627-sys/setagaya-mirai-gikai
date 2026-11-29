import { describe, expect, it } from "vitest";
import { filterPublishedBillIds } from "./filter-published-bill-ids";

describe("filterPublishedBillIds", () => {
  it("公開されていると確かめられた ID だけを返す", async () => {
    const published = await filterPublishedBillIds(
      ["a", "b", "c"],
      async (billId) => billId !== "b"
    );

    expect(published).toEqual(new Set(["a", "c"]));
  });

  it("確かめる途中で失敗した ID は、公開されていないものとして扱う", async () => {
    const failures: Array<{ billId: string; error: unknown }> = [];
    const failure = new Error("データベースにつながりません");

    const published = await filterPublishedBillIds(
      ["a", "b"],
      async (billId) => {
        if (billId === "b") {
          throw failure;
        }
        return true;
      },
      (billId, error) => failures.push({ billId, error })
    );

    expect(published).toEqual(new Set(["a"]));
    expect(failures).toEqual([{ billId: "b", error: failure }]);
  });

  it("ID がなければ、何も確かめずに空の集合を返す", async () => {
    let calls = 0;

    const published = await filterPublishedBillIds([], async () => {
      calls++;
      return true;
    });

    expect(published.size).toBe(0);
    expect(calls).toBe(0);
  });
});
