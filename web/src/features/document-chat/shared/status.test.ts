import { describe, expect, it } from "vitest";
import { currentStatus, formatDate } from "./status";

const status = [
  { label: "意見の受付", body: "11月30日まで", until: "2026-11-30" },
  { label: "これから", body: "検討が続きます" },
];

describe("currentStatus", () => {
  it("期限の日までは出す（日本の時刻で比べる）", () => {
    // 日本時間の 2026-11-30 23:59
    expect(
      currentStatus(status, new Date("2026-11-30T14:59:00Z"))
    ).toHaveLength(2);
  });

  it("期限の日を過ぎたら出さない", () => {
    // 日本時間の 2026-12-01 00:01
    expect(
      currentStatus(status, new Date("2026-11-30T15:01:00Z")).map(
        (item) => item.label
      )
    ).toEqual(["これから"]);
  });

  it("期限の無い項目は、いつでも出す", () => {
    expect(
      currentStatus([status[1]], new Date("2030-01-01T00:00:00Z"))
    ).toEqual([status[1]]);
  });

  it("項目が無ければ、空のまま返す", () => {
    expect(currentStatus([], new Date("2026-11-29T00:00:00Z"))).toEqual([]);
  });
});

describe("formatDate", () => {
  it("年月日の形にする（月と日の頭の0は付けない）", () => {
    expect(formatDate("2026-11-29")).toBe("2026年11月29日");
    expect(formatDate("2027-01-05")).toBe("2027年1月5日");
  });
});
