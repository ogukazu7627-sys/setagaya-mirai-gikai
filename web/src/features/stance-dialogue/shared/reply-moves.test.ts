import { describe, expect, it } from "vitest";
import { pickReplyMove, REPLY_MOVES, replyMoveSeed } from "./reply-moves";

describe("pickReplyMove", () => {
  it("同じ対話の中では、続く3回の返し方がすべて違う", () => {
    for (let seed = 0; seed < REPLY_MOVES.length; seed += 1) {
      const moves = [0, 1, 2].map((turn) => pickReplyMove(seed, turn));
      expect(new Set(moves).size, `seed ${seed}`).toBe(3);
    }
  });

  it("言い切る返し方と、問いで終える返し方が、かわりばんこに来る", () => {
    const asks = (move: string) => !move.includes("言い切って終えます");
    for (let seed = 0; seed < REPLY_MOVES.length; seed += 1)
      expect(asks(pickReplyMove(seed, 0)), `seed ${seed}`).not.toBe(
        asks(pickReplyMove(seed, 1))
      );
  });

  it("対話がちがえば、始まりの返し方もちがいうる", () => {
    expect(pickReplyMove(0, 0)).not.toBe(pickReplyMove(1, 0));
  });

  it("大きな数や負の数でも、返し方を1つ返す", () => {
    expect(REPLY_MOVES).toContain(pickReplyMove(1_000_003, 7));
    expect(REPLY_MOVES).toContain(pickReplyMove(-5, 0));
  });
});

describe("replyMoveSeed", () => {
  it("同じ対話のIDからは、いつも同じ数になる", () => {
    const id = "0b7d2c1e-0000-4000-8000-000000000001";
    expect(replyMoveSeed(id)).toBe(replyMoveSeed(id));
  });

  it("IDがちがえば、たいてい数もちがう", () => {
    expect(replyMoveSeed("a")).not.toBe(replyMoveSeed("b"));
  });
});
