import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  composeFallbackPoint,
  composeMirrorAsk,
  composeOpening,
} from "./dialogue-lines";

describe("composeOpening", () => {
  it("反対を選んだ人には、賛成する人たちの声を預かるAIとして名乗る", () => {
    const opening = composeOpening({
      topic,
      stance: "against",
      reasonIds: ["against-reason-sky"],
    });
    expect(opening).toContain("この計画に賛成する人たちの声を預かっているAI");
    expect(opening).toContain("実在のだれかではありません");
    expect(opening).toContain(
      "あなたは「反対」を選び、理由に「空や街並みが変わってしまう」を挙げてくれました。"
    );
    expect(opening).toContain("言い負かすつもりはありません");
  });

  it("賛成寄りを選んだ人には、反対する人たちの声を預かるAIとして名乗る", () => {
    const opening = composeOpening({
      topic,
      stance: "lean_for",
      reasonIds: [],
    });
    expect(opening).toContain("この計画に反対する人たちの声を預かっているAI");
    expect(opening).toContain(
      "あなたは「どちらかといえば賛成」を選んでくれました。"
    );
    expect(opening).toContain("そう考えるいちばんの理由を教えてください。");
  });

  it("理由を2つ選んだときは、両方を並べて、大事なほうを尋ねる", () => {
    const opening = composeOpening({
      topic,
      stance: "for",
      reasonIds: ["for-reason-walk", "for-reason-vitality"],
    });
    expect(opening).toContain(
      "「歩道や広場が広くなる」と「街がにぎわい、衰えにくくなる」"
    );
    expect(opening).toContain("なかでも大事だと思うことについて、");
  });

  it("実在しない理由のIDは無視する", () => {
    const opening = composeOpening({
      topic,
      stance: "for",
      reasonIds: ["no-such-reason"],
    });
    expect(opening).toContain("あなたは「賛成」を選んでくれました。");
  });
});

describe("composeMirrorAsk", () => {
  it("相手の側が守りたいものを、利用者の言葉で尋ねる", () => {
    expect(composeMirrorAsk("for")).toContain(
      "この計画に賛成する人たちがいちばん守りたいもの"
    );
    expect(composeMirrorAsk("against")).toContain(
      "この計画に反対する人たちがいちばん守りたいもの"
    );
  });
});

describe("composeFallbackPoint", () => {
  it("要旨をかぎ括弧に入れ、中のかぎ括弧は二重かぎ括弧に直す", () => {
    expect(composeFallbackPoint("140mは「上限」だ、と区は説明している。")).toBe(
      "こちらの側の記録から、要旨を1つ紹介します。「140mは『上限』だ、と区は説明している。」"
    );
  });
});
