import { describe, expect, it } from "vitest";
import { sortMessages } from "./records";
import { message } from "./test-helpers";

describe("sortMessages", () => {
  it("同じ番の中では、利用者の発言を先に並べる", () => {
    const sorted = sortMessages([
      message(1, "counterpart", "exchange"),
      message(1, "user", "exchange"),
    ]);
    expect(sorted.map((item) => item.role)).toEqual(["user", "counterpart"]);
  });

  it("番の小さい順に並べる", () => {
    const sorted = sortMessages([
      message(2, "counterpart", "exchange"),
      message(0, "counterpart", "listen"),
      message(2, "user", "exchange"),
      message(1, "counterpart", "exchange"),
      message(1, "user", "exchange"),
    ]);
    expect(sorted.map((item) => `${item.turnIndex}:${item.role}`)).toEqual([
      "0:counterpart",
      "1:user",
      "1:counterpart",
      "2:user",
      "2:counterpart",
    ]);
  });

  it("元の配列は書きかえない", () => {
    const original = [
      message(1, "counterpart", "exchange"),
      message(1, "user", "exchange"),
    ];
    sortMessages(original);
    expect(original.map((item) => item.role)).toEqual(["counterpart", "user"]);
  });
});
