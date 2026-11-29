import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  areKnownSeeds,
  areReasonsOfSide,
  counterMaterialIds,
  reasonLabels,
  selectedSeeds,
} from "./topic-lookup";

describe("reasonLabels", () => {
  it("選ばれた順に呼び名を返し、実在しないIDは飛ばす", () => {
    expect(
      reasonLabels(topic, [
        "against-reason-wind",
        "no-such-reason",
        "against-reason-sky",
      ])
    ).toEqual(["日影やビル風が心配", "空や街並みが変わってしまう"]);
  });
});

describe("counterMaterialIds", () => {
  it("理由ごとの材料をつなげ、重複は1つにする", () => {
    expect(
      counterMaterialIds(topic, ["against-reason-sky", "against-reason-wind"])
    ).toEqual(["for-cap", "for-slim", "wind-forecast"]);
  });

  it("理由を選んでいなければ空になる", () => {
    expect(counterMaterialIds(topic, [])).toEqual([]);
  });
});

describe("selectedSeeds", () => {
  it("選んだ種を、題材に書いた順で返す", () => {
    expect(
      selectedSeeds(topic, [
        "seed-lower",
        "seed-unknown",
        "seed-compare-heights",
      ]).map((seed) => seed.id)
    ).toEqual(["seed-compare-heights", "seed-lower"]);
  });
});

describe("areReasonsOfSide", () => {
  it("その側の理由だけなら true。何も選んでいなくても true", () => {
    expect(
      areReasonsOfSide(topic, "against", [
        "against-reason-sky",
        "against-reason-wind",
      ])
    ).toBe(true);
    expect(areReasonsOfSide(topic, "for", [])).toBe(true);
  });

  it("反対の側の理由や、実在しない理由が混ざっていれば false", () => {
    expect(areReasonsOfSide(topic, "against", ["for-reason-walk"])).toBe(false);
    expect(areReasonsOfSide(topic, "for", ["no-such-reason"])).toBe(false);
  });
});

describe("areKnownSeeds", () => {
  it("実在する種だけなら true、知らない種が混ざれば false", () => {
    expect(areKnownSeeds(topic, ["seed-lower", "seed-keep-talking"])).toBe(
      true
    );
    expect(areKnownSeeds(topic, ["seed-lower", "seed-unknown"])).toBe(false);
  });
});
