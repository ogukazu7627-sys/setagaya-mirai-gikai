import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  composeFallbackReply,
  composeMirrorAsk,
  composeOpening,
} from "./dialogue-lines";

describe("composeOpening", () => {
  it("反対を選んだ人には、賛成の役として、主張を言い切ってから理由に切りこむ", () => {
    const opening = composeOpening({
      topic,
      stance: "against",
      reasonIds: ["against-reason-sky"],
    });
    expect(opening).toBe(
      [
        `私は賛成です。${topic.sides.for.openingClaim}`,
        "あなたは「反対」で、理由は「空や街並みが変わってしまう」ですね。なぜ、そこがいちばん大事なのですか？",
      ].join("\n\n")
    );
  });

  it("賛成寄りを選んだ人には、反対の役として話しはじめる", () => {
    const opening = composeOpening({
      topic,
      stance: "lean_for",
      reasonIds: [],
    });
    expect(opening).toContain(
      `私は反対です。${topic.sides.against.openingClaim}`
    );
    expect(opening).toContain(
      "あなたは「どちらかといえば賛成」ですね。いちばんの理由は何ですか？"
    );
  });

  it("理由を2つ選んだときは、両方を並べて、より譲れないほうを尋ねる", () => {
    const opening = composeOpening({
      topic,
      stance: "for",
      reasonIds: ["for-reason-walk", "for-reason-vitality"],
    });
    expect(opening).toContain(
      "理由は「歩道や広場が広くなる」と「街がにぎわい、衰えにくくなる」ですね。より譲れないのは、どちらですか？"
    );
  });

  it("実在しない理由のIDは無視する", () => {
    const opening = composeOpening({
      topic,
      stance: "for",
      reasonIds: ["no-such-reason"],
    });
    expect(opening).toContain("あなたは「賛成」ですね。");
  });

  it("前置きや名乗りを入れず、理由を2つ選んだどの組み合わせでも短く話しはじめる", () => {
    const longest = (["for", "against"] as const).flatMap((stance) => {
      const ids = topic.reasons
        .filter((reason) => reason.side === stance)
        .map((reason) => reason.id);
      return ids.flatMap((first) =>
        ids
          .filter((second) => second !== first)
          .map((second) =>
            composeOpening({ topic, stance, reasonIds: [first, second] })
          )
      );
    });
    for (const opening of longest) {
      expect(opening).not.toContain("こんにちは");
      expect(opening.length, opening).toBeLessThanOrEqual(140);
    }
  });
});

describe("composeMirrorAsk", () => {
  it("役の側が守りたいものを、利用者の言葉で尋ねる", () => {
    expect(composeMirrorAsk("for")).toContain(
      "私たち賛成する側がいちばん守りたいもの"
    );
    expect(composeMirrorAsk("against")).toContain(
      "私たち反対する側がいちばん守りたいもの"
    );
  });
});

describe("composeFallbackReply", () => {
  it("要旨をかぎ括弧に入れ、中のかぎ括弧は二重かぎ括弧に直して、考えを尋ねる", () => {
    expect(composeFallbackReply("140mは「上限」だ、と区は説明している。")).toBe(
      "こちらからも、ひとつ出します。「140mは『上限』だ、と区は説明している。」これについては、どう考えますか？"
    );
  });
});
