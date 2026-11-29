import { describe, expect, it } from "vitest";
import {
  extractNumbers,
  findUngroundedDates,
  findUngroundedKanjiNumbers,
  findUngroundedNumbers,
} from "./numbers";

describe("extractNumbers", () => {
  it("数字を、すぐ後ろの単位と組にして拾う", () => {
    expect(
      extractNumbers("高さは25m、住戸数は400戸程度、容積率は150%、8階です")
    ).toEqual(["25m", "400戸", "150%", "8階"]);
  });

  it("全角・メートル・けた区切りのコンマをそろえる", () => {
    expect(extractNumbers("２５メートル、1，000人、2.5ｍ")).toEqual([
      "25m",
      "1000人",
      "2.5m",
    ]);
  });

  it("「3つ」「2点」のような数えるだけの1けたは拾わない", () => {
    expect(extractNumbers("次の3つの見直しと、2点の注意")).toEqual([]);
  });

  it("「第5回」「1番地区」のような回や番号は拾う", () => {
    expect(extractNumbers("第5回意見交換会、駒沢一丁目1番地区")).toEqual([
      "5回",
      "1番",
    ]);
  });
});

describe("findUngroundedNumbers", () => {
  it("根拠の文に同じ単位で出てくる数字は認める", () => {
    expect(
      findUngroundedNumbers("高さは25mです", ["絶対高さ制限は２５ｍとする"])
    ).toEqual([]);
  });

  it("単位がちがえば、同じ数でも認めない", () => {
    expect(findUngroundedNumbers("8階です", ["令和8年8月"])).toEqual(["8階"]);
  });

  it("根拠の文に無い数字を返す", () => {
    expect(findUngroundedNumbers("60mまで", ["25mまで"])).toEqual(["60m"]);
  });
});

describe("findUngroundedKanjiNumbers", () => {
  it("漢数字で書いた、根拠に無い数を見つける", () => {
    expect(
      findUngroundedKanjiNumbers("高さは六十メートル、八階建てです", [
        "高さは25m",
      ])
    ).toEqual(["六十m", "八階"]);
  });

  it("根拠の文に同じ書き方で出てくれば認める", () => {
    expect(
      findUngroundedKanjiNumbers("近代建築の三大巨匠、一人ひとり", [
        "一人ひとりの意見",
      ])
    ).toEqual([]);
  });

  it("地名や言い回しの漢数字（一丁目・一部・一方）は数として扱わない", () => {
    expect(
      findUngroundedKanjiNumbers("駒沢一丁目の一部では、一方で", [])
    ).toEqual([]);
  });
});

describe("findUngroundedDates", () => {
  const ground = [
    "第5回意見交換会（令和8年11月15日・16日）配布資料",
    "令和7年3月に説明会を開催。令和8（2026）年を目途に。令和 9 年 1 月下旬ごろ掲載予定",
    "日時1：令和8年8月2日（日）、3日（月）",
  ];

  it("根拠の文にある年と月、月と日の組は認める", () => {
    expect(
      findUngroundedDates(
        "令和8年11月15日と16日、令和7年3月、令和9年1月下旬、8月3日",
        ground
      )
    ).toEqual([]);
  });

  it("年と月を組みかえた日付を見つける", () => {
    expect(findUngroundedDates("令和8年3月に開催", ground)).toEqual([
      "令和8年3月",
    ]);
  });

  it("月と日を組みかえた日付を見つける", () => {
    expect(findUngroundedDates("11月3日に開催", ground)).toEqual(["11月3日"]);
  });

  it("西暦で言いかえた年と月は、同じ年月として認める", () => {
    expect(findUngroundedDates("2026年11月の資料", ground)).toEqual([]);
    expect(findUngroundedDates("2027年11月の資料", ground)).toEqual([
      "2027年11月",
    ]);
  });
});
