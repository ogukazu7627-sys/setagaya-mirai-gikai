import { describe, expect, it } from "vitest";
import {
  deriveProgress,
  MAX_EXCHANGE_REPLIES,
  MAX_TURN_INDEX,
  nextCounterpartPhase,
  progressStep,
  rejectTurn,
  userMessagePhase,
} from "./dialogue-state";
import { exchanged, message } from "./test-helpers";

describe("deriveProgress", () => {
  it("発言がまだ無いときは、最初の番が0になる", () => {
    expect(deriveProgress([])).toMatchObject({
      stage: "exchange",
      nextTurnIndex: 0,
      answersGiven: 0,
      canAdvance: false,
    });
  });

  it("最初のあいさつの直後は、やりとりの段階で、まだ先へは進めない", () => {
    expect(deriveProgress(exchanged(0))).toMatchObject({
      stage: "exchange",
      nextTurnIndex: 1,
      exchangeRepliesLeft: MAX_EXCHANGE_REPLIES,
      canAdvance: false,
    });
  });

  it("2回答えると、利用者が自分から次の段階へ進めるようになる", () => {
    expect(deriveProgress(exchanged(1)).canAdvance).toBe(false);
    expect(deriveProgress(exchanged(2)).canAdvance).toBe(true);
  });

  it("相手のAIが相手の側の気持ちを尋ねたら、言葉にする段階になる", () => {
    const messages = [
      ...exchanged(2),
      message(3, "user", "exchange"),
      message(3, "counterpart", "mirror"),
    ];
    expect(deriveProgress(messages)).toMatchObject({
      stage: "mirror",
      nextTurnIndex: 4,
      canAdvance: false,
    });
  });

  it("相手のAIが役を降りたら、歩み寄りの段階になる", () => {
    const messages = [
      ...exchanged(2),
      message(3, "counterpart", "mirror"),
      message(4, "user", "mirror"),
      message(4, "counterpart", "handoff"),
    ];
    expect(deriveProgress(messages).stage).toBe("bridge");
  });

  it("安全の案内は段階を進めず、番だけを進める", () => {
    const messages = [...exchanged(1), message(2, "counterpart", "pause")];
    expect(deriveProgress(messages)).toMatchObject({
      stage: "exchange",
      nextTurnIndex: 3,
      answersGiven: 1,
      exchangeRepliesLeft: MAX_EXCHANGE_REPLIES - 1,
    });
  });

  it("安全の案内がくり返されて番を使い切ったら、歩み寄りの段階へ進める", () => {
    const messages = [message(0, "counterpart", "listen")];
    for (let turn = 1; turn <= MAX_TURN_INDEX; turn++)
      messages.push(message(turn, "counterpart", "pause"));
    expect(deriveProgress(messages.slice(0, -1)).stage).toBe("exchange");
    const progress = deriveProgress(messages);
    expect(progress.stage).toBe("bridge");
    expect(rejectTurn(progress, "answer")).toBe("bridge_reached");
  });

  it("相手のAIが出した材料を、重複なしで集める", () => {
    const messages = [
      message(0, "counterpart", "listen"),
      message(1, "user", "exchange"),
      message(1, "counterpart", "exchange", { sourceIds: ["a", "b"] }),
      message(2, "user", "exchange"),
      message(2, "counterpart", "exchange", { sourceIds: ["b", "c"] }),
    ];
    expect(deriveProgress(messages).usedMaterialIds).toEqual(["a", "b", "c"]);
  });
});

describe("rejectTurn", () => {
  it("最初のあいさつが無いうちは受けつけない", () => {
    expect(rejectTurn(deriveProgress([]), "answer")).toBe("not_started");
  });

  it("やりとりの段階の回答は受けつける", () => {
    expect(rejectTurn(deriveProgress(exchanged(0)), "answer")).toBeNull();
  });

  it("回答が足りないうちは、次の段階へ進む操作を受けつけない", () => {
    expect(rejectTurn(deriveProgress(exchanged(1)), "advance")).toBe(
      "advance_too_early"
    );
    expect(rejectTurn(deriveProgress(exchanged(2)), "advance")).toBeNull();
  });

  it("言葉にする段階では、答えを書かずに進むことはできない", () => {
    const messages = [...exchanged(2), message(3, "counterpart", "mirror")];
    expect(rejectTurn(deriveProgress(messages), "advance")).toBe(
      "answer_required"
    );
    expect(rejectTurn(deriveProgress(messages), "answer")).toBeNull();
  });

  it("相手のAIが役を降りたあとは、会話を受けつけない", () => {
    const messages = [
      ...exchanged(2),
      message(3, "counterpart", "mirror"),
      message(4, "user", "mirror"),
      message(4, "counterpart", "handoff"),
    ];
    expect(rejectTurn(deriveProgress(messages), "answer")).toBe(
      "bridge_reached"
    );
  });
});

describe("nextCounterpartPhase", () => {
  it("声を出せる回数が残っているうちは、やりとりを続ける", () => {
    expect(nextCounterpartPhase(deriveProgress(exchanged(0)), "answer")).toBe(
      "exchange"
    );
    expect(
      nextCounterpartPhase(
        deriveProgress(exchanged(MAX_EXCHANGE_REPLIES - 1)),
        "answer"
      )
    ).toBe("exchange");
  });

  it("声を出せる回数を使い切ったら、相手の側の気持ちを尋ねる", () => {
    expect(
      nextCounterpartPhase(
        deriveProgress(exchanged(MAX_EXCHANGE_REPLIES)),
        "answer"
      )
    ).toBe("mirror");
  });

  it("利用者が自分から進んだときも、相手の側の気持ちを尋ねる", () => {
    expect(nextCounterpartPhase(deriveProgress(exchanged(2)), "advance")).toBe(
      "mirror"
    );
  });

  it("相手の側の気持ちへの答えには、役を降りる返事を返す", () => {
    const messages = [...exchanged(2), message(3, "counterpart", "mirror")];
    expect(nextCounterpartPhase(deriveProgress(messages), "answer")).toBe(
      "handoff"
    );
  });
});

describe("userMessagePhase と progressStep", () => {
  it("言葉にする段階での発言は mirror として保存する", () => {
    const mirror = deriveProgress([
      ...exchanged(2),
      message(3, "counterpart", "mirror"),
    ]);
    expect(userMessagePhase(mirror)).toBe("mirror");
    expect(userMessagePhase(deriveProgress(exchanged(1)))).toBe("exchange");
  });

  it("段階を、画面の3つの歩みに直す", () => {
    expect(progressStep("exchange")).toBe(1);
    expect(progressStep("mirror")).toBe(2);
    expect(progressStep("bridge")).toBe(3);
  });
});
