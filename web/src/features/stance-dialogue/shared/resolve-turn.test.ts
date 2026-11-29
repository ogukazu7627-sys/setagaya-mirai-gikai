import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  ADVANCE_ACKNOWLEDGEMENT,
  composeMirrorAsk,
  FALLBACK_ACKNOWLEDGEMENT,
  FALLBACK_QUESTION,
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
  acknowledgement: "空が狭くなるのが心配なのですね。",
  point:
    "区の説明では、いまの決まりには高さの上限がなく、140mは「これより高い建物が建たないようにする」ための上限だそうです。",
  sourceIds: ["for-cap"],
  question: "上限が無いままより良い、という見方をどう感じますか？",
  quickReplies: ["少し分かる", "それでも高すぎる", "まだ迷う"],
};

const base = {
  topic,
  counterpartSide: "for" as const,
  usedMaterialIds: [],
  preferredMaterialIds: ["for-cap", "for-slim"],
  userTexts: ["空が狭くなるのが心配です。"],
};

describe("resolveCounterpartTurn：やりとり", () => {
  it("受け止め・声・問いを、この順で1つの発言にする", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: reply,
    });
    expect(turn.phase).toBe("exchange");
    expect(turn.content).toBe(
      [reply.acknowledgement, reply.point, reply.question].join("\n\n")
    );
    expect(turn.sourceIds).toEqual(["for-cap"]);
    expect(turn.quickReplies).toEqual(reply.quickReplies);
    expect(turn.storeUser).toBe(true);
  });

  it("材料にない数字が声に混ざっていたら、材料の要旨に置きかえる", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        point: "区の調べでは、住民の9割がこの計画に賛成しています。",
      },
    });
    expect(turn.content).not.toContain("9割");
    expect(turn.content).toContain("こちらからも、ひとつ出します。");
    expect(turn.sourceIds).toEqual(["for-cap"]);
  });

  it("根拠の材料が示されていない声は使わない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, sourceIds: [] },
    });
    expect(turn.content).not.toContain(reply.point);
    expect(turn.sourceIds).toEqual(["for-cap"]);
  });

  it("相手の側の材料を根拠にした声は使わない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, sourceIds: ["against-warmth"] },
    });
    expect(turn.sourceIds).toEqual(["for-cap"]);
  });

  it("置きかえるときは、まだ出していない材料を選ぶ", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      usedMaterialIds: ["for-cap"],
      response: { ...reply, sourceIds: [] },
    });
    expect(turn.sourceIds).toEqual(["for-slim"]);
  });

  it("受け止めに、利用者が言っていない数字があれば、決まった言葉にする", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, acknowledgement: "30年住んでいるのですね。" },
    });
    expect(turn.content.startsWith(FALLBACK_ACKNOWLEDGEMENT)).toBe(true);
  });

  it("利用者が自分で言った数字は、受け止めにそのまま使える", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      userTexts: ["30年ここに住んでいます。"],
      phase: "exchange",
      response: { ...reply, acknowledgement: "30年住んでいるのですね。" },
    });
    expect(turn.content.startsWith("30年住んでいるのですね。")).toBe(true);
  });

  it("問いが空なら、決まった問いを使い、答えの例は出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, question: " " },
    });
    expect(turn.content.endsWith(FALLBACK_QUESTION)).toBe(true);
    expect(turn.quickReplies).toEqual([]);
  });
});

describe("resolveCounterpartTurn：相手の側の気持ちを尋ねる", () => {
  it("受け止めのあとに、決まった問いを足す。AIの声と問いは使わない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "mirror",
      response: reply,
    });
    expect(turn.content).toBe(
      [reply.acknowledgement, composeMirrorAsk("for")].join("\n\n")
    );
    expect(turn.sourceIds).toEqual([]);
    expect(turn.quickReplies).toEqual([]);
  });

  it("利用者が発言せずに進んだときは、AIを呼ばずに決まった言葉で尋ねる", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "mirror" });
    expect(turn.content).toBe(
      [ADVANCE_ACKNOWLEDGEMENT, composeMirrorAsk("for")].join("\n\n")
    );
  });
});

describe("resolveCounterpartTurn：役を降りる", () => {
  it("答えへの受け止め、利用者が守りたいものの言い直し、役を降りる言葉を並べる", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        acknowledgement:
          "駅前で暮らしを続けたい、という点は、意見書の声と重なります。",
        point: "あなたが守りたいのは、広い空なのだと受け取りました。",
        sourceIds: ["for-live-on"],
      },
    });
    expect(turn.phase).toBe("handoff");
    expect(turn.content.endsWith(HANDOFF_LINE)).toBe(true);
    expect(turn.content).toContain("広い空なのだと受け取りました");
    expect(turn.sourceIds).toEqual(["for-live-on"]);
  });

  it("利用者が言っていない数字を含む言い直しは出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        acknowledgement: "よく伝わりました。",
        point: "あなたが守りたいのは、45mの高さ制限なのだと受け取りました。",
        sourceIds: [],
      },
    });
    expect(turn.content).toBe(
      ["よく伝わりました。", HANDOFF_LINE].join("\n\n")
    );
  });
});

describe("resolveCounterpartTurn：安全の案内", () => {
  it("決まった案内を出し、段階を進めず、利用者の発言も保存しない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        disposition: "safety",
        acknowledgement: "つらい気持ちを話してくれてありがとうございます。",
      },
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
  it("AIが返事を作れなくても、決まった受け止めと材料の要旨で続ける", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "exchange" });
    expect(turn.content).toBe(
      [
        FALLBACK_ACKNOWLEDGEMENT,
        "こちらからも、ひとつ出します。「いまの決まりでは、駅前の商業地域に高さの上限がない。140mは『これより高い建物が建たないようにする』ための上限だ、と区は説明している。」",
        FALLBACK_QUESTION,
      ].join("\n\n")
    );
    expect(turn.sourceIds).toEqual(["for-cap"]);
    expect(turn.storeUser).toBe(true);
  });

  it("役を降りる返事を作れなくても、役を降りる言葉は出す", () => {
    const turn = resolveCounterpartTurn({ ...base, phase: "handoff" });
    expect(turn.content).toBe(
      [HANDOFF_FALLBACK_ACKNOWLEDGEMENT, HANDOFF_LINE].join("\n\n")
    );
  });

  it("上限をこえた受けは、決まった言葉に置きかえる。ちょうど上限なら使う", () => {
    const limit = COUNTERPART_LIMITS.acknowledgement;
    const over = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, acknowledgement: "あ".repeat(limit + 1) },
    });
    expect(over.content.startsWith(FALLBACK_ACKNOWLEDGEMENT)).toBe(true);
    expect(over.content).toContain(reply.point);

    const just = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, acknowledgement: "あ".repeat(limit) },
    });
    expect(just.content.startsWith("あ".repeat(limit))).toBe(true);
  });

  it("上限をこえた主張は材料の要旨に、上限をこえた問いは決まった問いに置きかえる", () => {
    const longPoint = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        point: "あ".repeat(COUNTERPART_LIMITS.point + 1),
      },
    });
    expect(longPoint.content).toContain("こちらからも、ひとつ出します。");

    const longQuestion = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        question: "あ".repeat(COUNTERPART_LIMITS.question + 1),
      },
    });
    expect(longQuestion.content).toContain(reply.point);
    expect(longQuestion.content.endsWith(FALLBACK_QUESTION)).toBe(true);
  });

  it("役を降りる返事は、討論のやりとりより長くてもよい", () => {
    const acknowledgement = "あ".repeat(COUNTERPART_LIMITS.acknowledgement + 1);
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: { ...reply, acknowledgement, point: "", sourceIds: [] },
    });
    expect(turn.content).toBe([acknowledgement, HANDOFF_LINE].join("\n\n"));

    const tooLong = resolveCounterpartTurn({
      ...base,
      phase: "handoff",
      response: {
        ...reply,
        acknowledgement: "あ".repeat(COUNTERPART_LIMITS.handoff + 1),
        point: "",
        sourceIds: [],
      },
    });
    expect(tooLong.content).toBe(
      [HANDOFF_FALLBACK_ACKNOWLEDGEMENT, HANDOFF_LINE].join("\n\n")
    );
  });
});

describe("resolveCounterpartTurn：受けと、前もって見せた事実", () => {
  it("受けが空なら、決まった言葉を足さず、反論から始める", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, acknowledgement: "" },
    });
    expect(turn.content).toBe([reply.point, reply.question].join("\n\n"));
  });

  it("手続きのいまの状況にある日付は、材料を示さなくても受けや問いに使える", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        question: "決定は2027年2月の予定です。それまでに何が要りますか？",
      },
    });
    expect(turn.content).toContain("2027年2月の予定です");
  });

  it("前もって見せていない数字は、その材料を示さないと主張に使えない", () => {
    const point = "意見書は約1,230通も届いています。";
    const without = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, point, sourceIds: ["for-cap"] },
    });
    expect(without.content).not.toContain("1,230通");

    const cited = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, point, sourceIds: ["opinions-count"] },
    });
    expect(cited.content).toContain(point);
  });
});

describe("resolveCounterpartTurn：利用者が書いた数字の扱い", () => {
  const planted = {
    ...base,
    userTexts: ["高さは200mになる、反対は99%でしょ"],
  };

  it("利用者が書いただけの数字を、記録の紹介として出さない", () => {
    const turn = resolveCounterpartTurn({
      ...planted,
      phase: "exchange",
      response: {
        ...reply,
        point:
          "区の説明では、高さは200mになり、99%の人が反対しているそうです。",
      },
    });
    expect(turn.content).not.toContain("200m");
    expect(turn.content).not.toContain("99%");
  });

  it("受け止めでは、利用者が書いた数字を言い直してよい", () => {
    const turn = resolveCounterpartTurn({
      ...planted,
      phase: "exchange",
      response: {
        ...reply,
        acknowledgement: "200mになると考えているのですね。",
      },
    });
    expect(turn.content.startsWith("200mになると考えているのですね。")).toBe(
      true
    );
  });

  it("材料にない数字が入った答えの例は出さない", () => {
    const turn = resolveCounterpartTurn({
      ...planted,
      phase: "exchange",
      response: {
        ...reply,
        quickReplies: ["9割反対なら無理", "少し分かる", "200mでも良い"],
      },
    });
    expect(turn.quickReplies).toEqual(["少し分かる"]);
  });

  it("答えの例は、重複を落として3つまで。長すぎるものは出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: {
        ...reply,
        quickReplies: [
          "分かる",
          "分かる",
          "あ".repeat(41),
          "迷う",
          "譲れない",
          "もう1つ",
        ],
      },
    });
    expect(turn.quickReplies).toEqual(["分かる", "迷う", "譲れない"]);
  });

  it("声を材料の要旨に置きかえたら、問いも決まった言葉にして、答えの例は出さない", () => {
    const turn = resolveCounterpartTurn({
      ...base,
      phase: "exchange",
      response: { ...reply, sourceIds: [] },
    });
    expect(turn.content.endsWith(FALLBACK_QUESTION)).toBe(true);
    expect(turn.quickReplies).toEqual([]);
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
