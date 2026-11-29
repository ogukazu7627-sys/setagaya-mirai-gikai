import { describe, expect, it } from "vitest";
import { SPEAKERS, speakerOf } from "./speaker";
import { testDocument, testPassage } from "./test-helpers";

describe("speakerOf", () => {
  it("資料の中の印から、だれの言葉かを決める", () => {
    const cases: [string, string][] = [
      ["世田谷区の考え方", SPEAKERS.ward],
      ["⇒世田谷区の考え方", SPEAKERS.ward],
      ["【区】", SPEAKERS.ward],
      ["所有者の考え方", SPEAKERS.owner],
      ["●所有者からの説明（要旨）", SPEAKERS.owner],
      ["ご意見及びご質問", SPEAKERS.participants],
      ["〔参加者（周辺住民）の意見〕", SPEAKERS.participants],
      ["【周辺住民からのご意見】", SPEAKERS.participants],
    ];
    for (const [role, speaker] of cases)
      expect(speakerOf(testPassage({ role })), role).toBe(speaker);
  });

  it("所有者からの意見は、参加者ではなく所有者の言葉とする", () => {
    expect(speakerOf(testPassage({ role: "【所有者からのご意見】" }))).toBe(
      SPEAKERS.owner
    );
  });

  it("印が無い箇所は、決めつけない", () => {
    expect(speakerOf(testPassage({ role: "" }), testDocument())).toBe("");
  });

  it("専門家のコメントの資料は、印が無くても専門家の言葉とする", () => {
    expect(
      speakerOf(testPassage({ role: "" }), testDocument({ kind: "expert" }))
    ).toBe(SPEAKERS.expert);
  });
});
