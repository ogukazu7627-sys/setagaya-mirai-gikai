import { describe, expect, it } from "vitest";
import { formatColumnDate, toColumnIsoDate } from "./format-column-date";

describe("formatColumnDate", () => {
  it("YYYY-MM-DD を、ゼロを外した年月日にする", () => {
    expect(formatColumnDate("2026-11-29")).toBe("2026年11月29日");
    expect(formatColumnDate("2027-01-08")).toBe("2027年1月8日");
  });
});

describe("toColumnIsoDate", () => {
  it("日本時間のその日の始まりを返す", () => {
    expect(toColumnIsoDate("2026-11-29")).toBe("2026-11-29T00:00:00+09:00");
    expect(new Date(toColumnIsoDate("2026-11-29")).toISOString()).toBe(
      "2026-11-28T15:00:00.000Z"
    );
  });
});
