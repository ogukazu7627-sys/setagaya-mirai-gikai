import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  ADVANCE_ACKNOWLEDGEMENT,
  composeFallbackReply,
  composeMirrorAsk,
  HANDOFF_FALLBACK_ACKNOWLEDGEMENT,
  HANDOFF_LINE,
  SAFETY_GUIDANCE,
} from "./dialogue-lines";
import {
  composeFallbackCard,
  resolveCard,
  resolveCounterpartTurn,
} from "./resolve-turn";
import {
  COUNTERPART_LIMITS,
  type CounterpartTurn,
  MAX_CARD_FIELD_LENGTH,
} from "./schemas";

const reply: CounterpartTurn = {
  disposition: "reply",
  reply:
    "いや、上限が無いままのほうが怖くないですか。区の資料だと、いまは高さの決まりが無くて、140mは「これ以上は建てさせない」ための線なんです。",
  recognition: "",
  sourceIds: ["for-cap"],
  quickReplies: ["少し分かる", "それでも高すぎる", "まだ迷う"],
};

const base = {
  topic,
  counterpartSide: "for" as const,
  usedMaterialIds: [],
  preferredMaterialIds: ["for-cap", "for-slim"],
  userTexts: ["空が狭くなるのが心配です。"],
};

const capSummary = topic.materials.find((material) => material.id === "for-cap")
  ?.summary as string;

function exchange(
  response: Partial<CounterpartTurn>,
  context: { usedMaterialIds?: string[]; userTexts?: string[] } = {}
) {
  return resolveCounterpartTurn({
    ...base,
    ...context,
    phase: "exchange",
    response: { ...reply, ...response },
  });
}

describe("resolveCounterpartTurn：やりとり", () => {
  it("AIの発言を、枠に分けずにそのまま1つの発言として出す", () => {
    const turn = exchange({});
    expect(turn).toEqual({
      phase: "exchange",
      content: reply.reply,
      sourceIds: ["for-cap"],
      quickReplies: reply.quickReplies,
      storeUser: true,
    });
  });

  it("改行が入っていても、ひと続きの発言にする", () => {
    const turn = exchange({
      reply: "そこなんです。\n\nでも、私は譲れません。",
      sourceIds: [],
    });
    expect(turn.content).toBe("そこなんです。でも、私は譲れません。");
  });

  it("新しい材料を出さない発言は、根拠の札なしでそのまま出す", () => {
    const turn = exchange({ reply: "いや、そこは譲れません。", sourceIds: [] });
    expect(turn.content).toBe("いや、そこは譲れません。");
    expect(turn.sourceIds).toEqual([]);
  });

  it("材料にない数字が混ざっていたら、材料の要旨に置きかえる", () => {
    const turn = exchange({
      reply: "区の調べでは、住民の9割がこの計画に賛成しています。",
    });
    expect(turn.content).toBe(composeFallbackReply(capSummary));
    expect(turn.sourceIds).toEqual(["for-cap"]);
    expect(turn.quickReplies).toEqual([]);
  });

  it("相手の側の材料は、根拠にできない", () => {
    const turn = exchange({
      reply: "10階建てくらいなら受け入れる、という声もあります。",
      sourceIds: ["against-ten-floors"],
    });
    expect(turn.content).toBe(composeFallbackReply(capSummary));
  });

  it("置きかえるときは、まだ出していない材料を選ぶ", () => {
    const turn = exchange(
      { reply: "住民の9割が賛成です。", sourceIds: [] },
      { usedMaterialIds: ["for-cap"] }
    );
    expect(turn.sourceIds).toEqual(["for-slim"]);
  });

  it("利用者が言っていない数字に触れた発言は、材料の要旨に置きかえる", () => {
    const turn = exchange({
      reply: "30年も住んでいるなら、なおさらです。",
      sourceIds: [],
    });
    expect(turn.content).toBe(composeFallbackReply(capSummary));
  });

  it("利用者が自分で言った数字には、触れてよい", () => {
    const text = "30年も住んでいるなら、なおさら街の先を考えませんか。";
    const turn = exchange(
      { reply: text, sourceIds: [] },
      { userTexts: ["30年ここに住んでいます。"] }
    );
    expect(turn.content).toBe(text);
  });

  it("会話ですでに出した材料の数字は、もう一度示さなくても使える", () => {
    const text = "さっきの約1,700㎡の広場、あれは大きいですよ。";
    expect(exchange({ reply: text, sourceIds: [] }).content).not.toContain(
      "1,700㎡"
    );
    expect(
      exchange(
        { reply: text, sourceIds: [] },
        { usedMaterialIds: ["for-plaza"] }
      ).content
    ).toBe(text);
  });
});

describe("resolveCounterpartTurn：相手の側の気持ちを尋ねる", () => {
  it("ひとことのあとに、決まった問いを足す", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "mirror",
      response: {
        ...reply,
        reply: "なるほど、そこが引っかかるんですね。",
        sourceIds: [],
      },
    });
    expect(turn.content).toBe(
      ["なるほど、そこが引っかかるんですね。", composeMirrorAsk("for")].join(
        "\n\n"
      )
    );
    expect(turn.sourceIds).toEqual([]);
    expect(turn.quickReplies).toEqual([]);
  });

  it("ここで新しい材料の数字を出しても、使わない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "mirror",
      response: {
        ...reply,
        reply: "区の資料だと、広場は約1,700㎡です。",
        sourceIds: ["for-plaza"],
      },
    });
    expect(turn.content).toBe(
      [ADVANCE_ACKNOWLEDGEMENT, composeMirrorAsk("for")].join("\n\n")
    );
    expect(turn.sourceIds).toEqual([]);
  });

  it("利用者が発言せずに進んだときは、AIを呼ばずに決まった言葉で尋ねる", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "mirror" });
    expect(turn.content).toBe(
      [ADVANCE_ACKNOWLEDGEMENT, composeMirrorAsk("for")].join("\n\n")
    );
  });
});

describe("resolveCounterpartTurn：役を降りる", () => {
  it("答えへの受け、利用者が守りたいものの言い直し、役を降りる言葉を並べる", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        reply: "駅前で暮らしを続けたい、という点は、私たちの思いと重なります。",
        recognition: "あなたが守りたいのは、広い空なのだと受け取りました。",
        sourceIds: ["for-live-on"],
      },
    });
    expect(turn.phase).toBe("handoff");
    expect(turn.content).toBe(
      [
        "駅前で暮らしを続けたい、という点は、私たちの思いと重なります。",
        "あなたが守りたいのは、広い空なのだと受け取りました。",
        HANDOFF_LINE,
      ].join("\n\n")
    );
    expect(turn.sourceIds).toEqual(["for-live-on"]);
  });

  it("利用者が言っていない数字を含む言い直しは出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        reply: "よく伝わりました。",
        recognition:
          "あなたが守りたいのは、45mの高さ制限なのだと受け取りました。",
        sourceIds: [],
      },
    });
    expect(turn.content).toBe(
      ["よく伝わりました。", HANDOFF_LINE].join("\n\n")
    );
  });

  it("受けが使えないときは、お礼の言葉にして、根拠の札も出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        reply: "あ".repeat(COUNTERPART_LIMITS.reply + 1),
        sourceIds: ["for-live-on"],
      },
    });
    expect(turn.content).toBe(
      [HANDOFF_FALLBACK_ACKNOWLEDGEMENT, HANDOFF_LINE].join("\n\n")
    );
    expect(turn.sourceIds).toEqual([]);
  });
});

describe("resolveCounterpartTurn：安全の案内", () => {
  it("決まった案内を出し、段階を進めず、利用者の発言も保存しない", () => {
    const turn = exchange({
      disposition: "safety",
      reply: "つらい気持ちを話してくれてありがとうございます。",
    });
    // 相談先をまちがえないよう、AIが書いた文は使わない。
    expect(turn).toEqual({
      phase: "pause",
      content: SAFETY_GUIDANCE,
      sourceIds: [],
      quickReplies: [],
      storeUser: false,
    });
  });
});

describe("resolveCounterpartTurn：AIの返事が使えないとき", () => {
  it("AIが返事を作れなくても、材料の要旨を出して続ける", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "exchange" });
    expect(turn.content).toBe(composeFallbackReply(capSummary));
    expect(turn.sourceIds).toEqual(["for-cap"]);
    expect(turn.storeUser).toBe(true);
  });

  it("役を降りる返事を作れなくても、役を降りる言葉は出す", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "handoff" });
    expect(turn.content).toBe(
      [HANDOFF_FALLBACK_ACKNOWLEDGEMENT, HANDOFF_LINE].join("\n\n")
    );
  });

  it("上限をこえた発言は、材料の要旨に置きかえる。ちょうど上限なら使う", () => {
    const limit = COUNTERPART_LIMITS.reply;
    expect(
      exchange({ reply: "あ".repeat(limit + 1), sourceIds: [] }).content
    ).toBe(composeFallbackReply(capSummary));
    expect(exchange({ reply: "あ".repeat(limit), sourceIds: [] }).content).toBe(
      "あ".repeat(limit)
    );
  });

  it("空の発言は、材料の要旨に置きかえる", () => {
    expect(exchange({ reply: " " }).content).toBe(
      composeFallbackReply(capSummary)
    );
  });
});

describe("resolveCounterpartTurn：前もって見せた事実", () => {
  it("手続きのいまの状況にある日付は、材料を示さなくても使える", () => {
    const text = "決定は2027年2月の予定です。それまでに何が要りますか？";
    expect(exchange({ reply: text, sourceIds: [] }).content).toBe(text);
  });

  it("前もって見せていない数字は、その材料を示さないと使えない", () => {
    const text = "意見書は約1,230通も届いています。";
    expect(
      exchange({ reply: text, sourceIds: ["for-cap"] }).content
    ).not.toContain("1,230通");
    expect(
      exchange({ reply: text, sourceIds: ["opinions-count"] }).content
    ).toBe(text);
  });
});

describe("resolveCounterpartTurn：利用者が書いた数字の扱い", () => {
  const planted = { userTexts: ["高さは200mになる、反対は99%でしょ"] };

  it("利用者が持ちこんだ数字を、区や資料の話として言い直した発言は出さない", () => {
    const turn = exchange(
      {
        reply:
          "区の説明では、高さは200mになり、99%の人が反対しているそうです。",
      },
      planted
    );
    expect(turn.content).not.toContain("200m");
    expect(turn.content).not.toContain("99%");
  });

  it("利用者の話として触れるなら、利用者が書いた数字を口にしてよい", () => {
    const text = "あなたの言う200mというのは、記録では確かめられていません。";
    const turn = exchange({ reply: text, sourceIds: [] }, planted);
    expect(turn.content).toBe(text);
  });

  it("材料にない数字が入った答えの例は出さない", () => {
    const turn = exchange(
      { quickReplies: ["9割反対なら無理", "少し分かる", "200mでも良い"] },
      planted
    );
    expect(turn.quickReplies).toEqual(["少し分かる"]);
  });

  it("答えの例は、重複を落として3つまで。長すぎるものは出さない", () => {
    const turn = exchange({
      quickReplies: [
        "分かる",
        "分かる",
        "あ".repeat(41),
        "迷う",
        "譲れない",
        "もう1つ",
      ],
    });
    expect(turn.quickReplies).toEqual(["分かる", "迷う", "譲れない"]);
  });
});

const selection = {
  topic,
  stance: "against" as const,
  reasonIds: ["against-reason-sky"],
  bridgeChoice: "bridge" as const,
  seedIds: ["seed-compare-heights"],
  note: "まずは見比べたい。",
};

describe("composeFallbackCard", () => {
  it("選んだ立場・理由・種だけからカードを作る", () => {
    const card = composeFallbackCard(selection);
    expect(card.startingPoint).toBe(
      "私は、この計画に「反対」の立場です。理由は、「空や街並みが変わってしまう」です。"
    );
    expect(card.understood).toBe("");
    expect(card.proposal).toContain(
      "「高さのちがう案を並べて、見比べてから決める」"
    );
    expect(card.proposal).toContain("まずは見比べたい。");
    expect(card.openQuestion.length).toBeGreaterThan(0);
  });

  it("歩み寄れないを選んだときは、折衷案を作らない", () => {
    const card = composeFallbackCard({
      ...selection,
      bridgeChoice: "no_bridge",
      seedIds: [],
      note: "",
    });
    expect(card.proposal).toBe(
      "いまの時点では、歩み寄れる点を見つけられませんでした。"
    );
    expect(card.openQuestion).toBe("");
  });
});

describe("resolveCard", () => {
  const draft = {
    startingPoint: "私は、空が狭くなるのが心配で、この計画に反対です。",
    understood: "駅前で暮らしを続けたい人がいることは、分かります。",
    proposal: "高さのちがう案を見比べてから決めるなら、歩み寄れると考えます。",
    openQuestion: "見比べる時間が取れるのかが気になります。",
  };

  it("数字の裏づけに問題がなければ、AIの下書きをそのまま使う", () => {
    expect(
      resolveCard({ ...selection, userTexts: ["空が心配です"], draft })
    ).toEqual(draft);
  });

  it("利用者が言っていない数字が入った項目だけ、AIを使わない版に置きかえる", () => {
    const card = resolveCard({
      ...selection,
      userTexts: ["空が心配です"],
      draft: { ...draft, proposal: "高さを60mに下げる案を提案します。" },
    });
    expect(card.proposal).not.toContain("60m");
    expect(card.proposal).toContain("見比べてから決める");
    expect(card.understood).toBe(draft.understood);
  });

  it("選んだ種に書いてある数字は使える", () => {
    const card = resolveCard({
      ...selection,
      userTexts: [],
      draft: { ...draft, proposal: "80mや100mの案と見比べたいです。" },
    });
    expect(card.proposal).toBe("80mや100mの案と見比べたいです。");
  });

  it("会話で相手のAIが出した材料の数字は、うなずいた点として残せる", () => {
    const understood =
      "62棟のうち30棟が古い基準だという話は、もっともだと思います。";
    expect(
      resolveCard({
        ...selection,
        userTexts: [],
        draft: { ...draft, understood },
      }).understood
    ).toBe("");
    expect(
      resolveCard({
        ...selection,
        userTexts: [],
        shownMaterialTexts: ["建物62棟のうち、30棟（48.4%）が古い耐震基準"],
        draft: { ...draft, understood },
      }).understood
    ).toBe(understood);
  });

  it("長いメモをつなげても、どの欄も保存できる長さに収まる", () => {
    const card = resolveCard({
      ...selection,
      note: "あ".repeat(600),
      userTexts: [],
    });
    expect(card.proposal.length).toBe(MAX_CARD_FIELD_LENGTH);
    expect(
      resolveCard({
        ...selection,
        userTexts: [],
        draft: { ...draft, openQuestion: "あ".repeat(500) },
      }).openQuestion.length
    ).toBe(MAX_CARD_FIELD_LENGTH);
  });

  it("AIの下書きが無いときは、AIを使わない版を返す", () => {
    expect(resolveCard({ ...selection, userTexts: [] })).toEqual(
      composeFallbackCard(selection)
    );
  });
});
