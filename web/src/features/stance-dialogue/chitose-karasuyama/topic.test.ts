import { describe, expect, it } from "vitest";
import { findUngroundedNumbers, materialText } from "../shared/grounding";
import { SIDES, STANCES } from "../shared/types";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "./topic";

const materialIds = topic.materials.map((material) => material.id);

describe("千歳烏山の対話の材料", () => {
  it("材料・理由・折衷の種のIDが重複していない", () => {
    for (const ids of [
      materialIds,
      topic.reasons.map((reason) => reason.id),
      topic.seeds.map((seed) => seed.id),
    ])
      expect(new Set(ids).size).toBe(ids.length);
  });

  it("すべての材料に、出どころが書いてある", () => {
    for (const material of topic.materials) {
      expect(material.sourceLabel.length, material.id).toBeGreaterThan(5);
      expect(material.summary.length, material.id).toBeGreaterThan(10);
    }
  });

  it("区の資料へのリンクは、区の公式サイトだけを指す", () => {
    for (const material of topic.materials) {
      if (material.sourceUrl)
        expect(material.sourceUrl, material.id).toMatch(
          /^https:\/\/www\.city\.setagaya\.lg\.jp\//
        );
    }
    for (const exit of topic.exits)
      expect(exit.url).toMatch(/^https:\/\/www\.city\.setagaya\.lg\.jp\//);
  });

  it("賛成側と反対側の声の数に、大きな差がない", () => {
    const count = (side: string) =>
      topic.materials.filter((material) => material.side === side).length;
    expect(Math.abs(count("for") - count("against"))).toBeLessThanOrEqual(2);
    expect(count("for")).toBeGreaterThanOrEqual(8);
    expect(count("against")).toBeGreaterThanOrEqual(8);
  });

  it("要旨に出てくる数字は、原文か出どころの表記にもある（原文がある材料）", () => {
    for (const material of topic.materials) {
      if (!material.quote) continue;
      expect(
        findUngroundedNumbers(material.summary, [
          material.quote,
          material.sourceLabel,
        ]),
        material.id
      ).toEqual([]);
    }
  });

  it("声の数の断り書きは、割合を示す実在の材料を出どころにしている", () => {
    expect(materialIds).toContain(topic.balanceNote.materialId);
    expect(topic.balanceNote.text.length).toBeGreaterThan(10);
  });

  it("前提のくわしい文は、実在する材料を出どころにしている", () => {
    for (const item of topic.premise) {
      const material = topic.materials.find(
        (candidate) => candidate.id === item.materialId
      );
      expect(material, item.materialId).toBeDefined();
      if (material)
        expect(
          findUngroundedNumbers(item.text, [materialText(material)]),
          item.materialId
        ).toEqual([]);
    }
  });

  it("前提の見出しと値は空でなく、数字はくわしい文と材料にもある", () => {
    for (const item of topic.premise) {
      const material = topic.materials.find(
        (candidate) => candidate.id === item.materialId
      );
      expect(item.label.length, item.materialId).toBeGreaterThan(0);
      expect(item.value.length, item.materialId).toBeGreaterThan(0);
      const shown = `${item.label}\n${item.value}\n${item.note ?? ""}`;
      expect(
        findUngroundedNumbers(shown, [item.text]),
        item.materialId
      ).toEqual([]);
      if (material)
        expect(
          findUngroundedNumbers(shown, [materialText(material)]),
          item.materialId
        ).toEqual([]);
    }
    // 画面では見出しを並びの鍵にしているので、重なってはいけない。
    const labels = topic.premise.map((item) => item.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("手続きのいまの状況の文は、実在する材料を出どころにしている", () => {
    const material = topic.materials.find(
      (candidate) => candidate.id === topic.status.materialId
    );
    expect(material).toBeDefined();
    if (material)
      expect(
        findUngroundedNumbers(topic.status.text, [materialText(material)])
      ).toEqual([]);
  });

  it("前提には、賛成する側の事実と、反対する側が心配する事実の両方がある", () => {
    const ids = topic.premise.map((item) => item.materialId);
    // 歩道が広がること（賛成する側の材料）と、風が強まる予測（共通の事実）を並べている。
    expect(ids).toContain("for-sidewalk");
    expect(ids).toContain("wind-forecast");
  });

  it("どちらの役の最初の主張も、材料にない数字を含まない", () => {
    const record = topic.premise.map((item) => item.text);
    for (const side of SIDES) {
      const claim = topic.sides[side].openingClaim;
      expect(claim.length, side).toBeGreaterThan(0);
      expect(findUngroundedNumbers(claim, record), side).toEqual([]);
    }
  });

  it("歩み寄りの種の絵柄は、ひとつずつ違う", () => {
    const icons = topic.seeds.map((seed) => seed.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("どの立場にも呼び名があり、どちらの側にも理由が5つ以上ある", () => {
    for (const stance of STANCES)
      expect(topic.stanceLabels[stance].length).toBeGreaterThan(0);
    for (const side of SIDES)
      expect(
        topic.reasons.filter((reason) => reason.side === side).length
      ).toBeGreaterThanOrEqual(5);
  });

  it("理由ごとの最初の材料は、反対の側のAIが使えるものになっている", () => {
    for (const reason of topic.reasons) {
      expect(reason.counterMaterialIds.length, reason.id).toBeGreaterThan(0);
      for (const id of reason.counterMaterialIds) {
        const material = topic.materials.find((item) => item.id === id);
        expect(material, `${reason.id} → ${id}`).toBeDefined();
        expect(material?.side, `${reason.id} → ${id}`).not.toBe(reason.side);
      }
    }
  });

  it("折衷の種は、両方の側に何を残すかと、残る課題を書いている", () => {
    expect(topic.seeds.length).toBeGreaterThanOrEqual(5);
    for (const seed of topic.seeds) {
      expect(seed.keepsFor.length, seed.id).toBeGreaterThan(5);
      expect(seed.keepsAgainst.length, seed.id).toBeGreaterThan(5);
      expect(seed.openIssue.length, seed.id).toBeGreaterThan(5);
      expect(seed.materialIds.length, seed.id).toBeGreaterThan(0);
      for (const id of seed.materialIds)
        expect(materialIds, `${seed.id} → ${id}`).toContain(id);
    }
  });

  it("折衷の種に出てくる数字は、根拠にした材料にもある", () => {
    for (const seed of topic.seeds) {
      const ground = topic.materials
        .filter((material) => seed.materialIds.includes(material.id))
        .map(materialText);
      expect(
        findUngroundedNumbers(
          [seed.title, seed.detail, seed.openIssue].join("\n"),
          ground
        ),
        seed.id
      ).toEqual([]);
    }
  });
});
