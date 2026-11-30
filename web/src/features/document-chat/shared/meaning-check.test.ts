import { describe, expect, it } from "vitest";
import { NO_JUDGEMENT_SENTENCE } from "./fixed-lines";
import {
  type CheckMeaning,
  isMeaningProblem,
  MEANING_UNAVAILABLE,
  type MeaningCheckInput,
  readMeaningVerdicts,
  resolveAnswerWithMeaningCheck,
  toMeaningCheckOutput,
} from "./meaning-check";
import type { ResolveContext } from "./resolve-answer";
import type {
  MeaningCheckOutput,
  MeaningVerdict,
  ModelAnswer,
} from "./schemas";
import { testDocument, testPassage } from "./test-helpers";

const impact = testPassage({
  id: "d1-p17",
  page: 17,
  context: "⑤総合的判断資料 ＞ 世田谷区の考え方",
  role: "世田谷区の考え方",
  text: "区は地区計画策定の検討段階において、影響評価を実施する予定はありません。\nその理由として、法令上、影響評価の実施が義務付けられていないことが挙げられます。",
});
const rules = testPassage({
  id: "d1-p41",
  page: 41,
  context: "⑦建築物等の高さの最高限度",
  text: "基本は、現在の制限のまま（10m）\n別表に示す要件に適合する場合は、25m",
});

const context: ResolveContext = {
  subject: "駒沢一丁目1番地区（旧林愛作邸）の街づくり",
  question: "影響の評価はしますか？",
  provided: [impact, rules],
  nearest: [impact, rules],
  documents: [testDocument()],
};

const IMPACT_CITATION = {
  passageId: "d1-p17",
  quote:
    "区は地区計画策定の検討段階において、影響評価を実施する予定はありません。",
};
const RULES_CITATION = {
  passageId: "d1-p41",
  quote: "基本は、現在の制限のまま（10m）",
};

/** 資料の言葉で書いた、正しい文。 */
const GROUNDED =
  "区は地区計画策定の検討段階において、影響評価を実施する予定はありません。";
/** 資料の言葉のまま、肯定と否定を逆にした文。言葉の重なりは 1.00 になる。 */
const REVERSED =
  "区は地区計画策定の検討段階において、影響評価を実施する予定です。";
/** やさしい言葉に言いかえた文。言葉の重なりは5割に届かない。 */
const PLAIN = "高さの上限は、基本は今と同じ10mのままです。";

function answer(overrides: Partial<ModelAnswer>): ModelAnswer {
  return {
    kind: "answer",
    answer: GROUNDED,
    citations: [IMPACT_CITATION],
    searchQueries: [],
    ...overrides,
  };
}
const plain = answer({ answer: PLAIN, citations: [RULES_CITATION] });

/** 決まった返事を返す検査役。渡されたものを calls に残す。 */
function judgeReturning(output: MeaningCheckOutput | null) {
  const calls: MeaningCheckInput[] = [];
  const checkMeaning: CheckMeaning = async (input) => {
    calls.push(input);
    return output;
  };
  return { checkMeaning, calls };
}
/** 文の順に、決まった判定を返す検査役。 */
const judge = (...verdicts: MeaningVerdict[]) =>
  judgeReturning(toMeaningCheckOutput(verdicts));
/** 呼べなかった検査役。 */
const unavailable = () => judgeReturning(null);

const resolve = (
  model: ModelAnswer,
  { checkMeaning }: ReturnType<typeof judge>
) => resolveAnswerWithMeaningCheck(model, context, checkMeaning);

describe("toMeaningCheckOutput・readMeaningVerdicts（検査役の返事と、文の並びどおりの判定）", () => {
  it("判定の並びに、1からの番号を付ける", () => {
    expect(toMeaningCheckOutput(["supported", "no_claim"])).toEqual({
      verdicts: [
        { n: 1, verdict: "supported" },
        { n: 2, verdict: "no_claim" },
      ],
    });
  });

  it("番号の順に並べて返す", () => {
    expect(
      readMeaningVerdicts(
        {
          verdicts: [
            { n: 2, verdict: "unsupported" },
            { n: 1, verdict: "supported" },
            { n: 3, verdict: "no_claim" },
          ],
        },
        3
      )
    ).toEqual(["supported", "unsupported", "no_claim"]);
  });

  it("文の数と合わない返事は、読めなかったものとする", () => {
    const three = toMeaningCheckOutput(["supported", "supported", "supported"]);
    expect(readMeaningVerdicts(three, 2)).toBeNull();
    expect(readMeaningVerdicts(three, 4)).toBeNull();
    expect(readMeaningVerdicts({ verdicts: [] }, 1)).toBeNull();
  });

  it.each([
    ["同じ番号が重なっている", [1, 1]],
    ["番号が0から始まっている", [0, 1]],
    ["番号が飛んでいる", [1, 3]],
    ["番号が整数になっていない", [1, 1.5]],
    ["番号が負の数になっている", [-1, 1]],
  ])("%s返事は、読めなかったものとする", (_, numbers) => {
    expect(
      readMeaningVerdicts(
        { verdicts: numbers.map((n) => ({ n, verdict: "supported" })) },
        2
      )
    ).toBeNull();
  });
});

describe("resolveAnswerWithMeaningCheck（意味の検査で止める）", () => {
  it("資料の言葉のまま意味を逆にした文は、言葉の重なりでは止まらないが、意味の検査で止まる", async () => {
    // 検査役を呼べなければ、この文は通ってしまう（言葉の重なりは 1.00）。
    const byOverlap = await resolve(
      answer({ answer: REVERSED }),
      unavailable()
    );
    expect(byOverlap.answer.status).toBe("answered");

    const resolved = await resolve(
      answer({ answer: REVERSED }),
      judge("unsupported")
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.answer.text).not.toContain("予定です");
    expect(resolved.diagnostics).toEqual(["meaning 1/1"]);
  });

  it("1文でも「書かれていない」とされたら、答えぜんたいを止め、外れた文を書き直しの材料に残す", async () => {
    const fabricated = "そのため、交通への影響を心配する必要はありません。";
    const resolved = await resolve(
      answer({
        answer: `区は、影響評価を実施する予定はないとしています。${fabricated}`,
      }),
      judge("supported", "unsupported")
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["meaning 1/2"]);
    expect(resolved.inspection?.problems).toEqual([
      { code: "meaning", measure: "1/2", sentences: [fabricated] },
    ]);
    // 画面には、AIが根拠に選んだ資料の文を見せる。
    expect(resolved.answer.related[0].passageId).toBe("d1-p17");
  });

  it("検査の覚え書きには、答えの中身を入れない", async () => {
    const { diagnostics } = await resolve(
      answer({ answer: REVERSED }),
      judge("unsupported")
    );
    expect(JSON.stringify(diagnostics)).not.toMatch(/影響|予定/);
  });
});

describe("resolveAnswerWithMeaningCheck（やさしい言いかえを通す）", () => {
  it("検査役が「書かれている」とした文は、言葉の重なりが小さくても出す", async () => {
    const resolved = await resolve(plain, judge("supported"));
    expect(resolved.answer).toMatchObject({ status: "answered", text: PLAIN });
    expect(resolved.diagnostics).toEqual([]);
    expect(resolved.meaningUnavailable).toBeUndefined();
  });
});

describe("resolveAnswerWithMeaningCheck（検査役を呼べなかったとき）", () => {
  it("言葉の重なりで判定し、そのことを覚え書きに残す", async () => {
    const resolved = await resolve(plain, unavailable());
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual([
      expect.stringMatching(/^sentence_overlap \d+\/\d+$/),
      expect.stringMatching(/^answer_overlap \d+\/\d+$/),
      MEANING_UNAVAILABLE,
    ]);
    expect(resolved.meaningUnavailable).toBe(true);
  });

  it("資料の言葉で書いた答えは出す（検査役を呼べなかったことは、覚え書きに残す）", async () => {
    const resolved = await resolve(answer({}), unavailable());
    expect(resolved.answer.status).toBe("answered");
    expect(resolved.diagnostics).toEqual([MEANING_UNAVAILABLE]);
    expect(resolved.meaningUnavailable).toBe(true);
  });
});

describe("resolveAnswerWithMeaningCheck（検査役の返事を、答えの文と結べなかったとき）", () => {
  it("言葉の重なりには戻さず、答えを止める", async () => {
    // 資料の言葉で書いた答えなので、言葉の重なりに戻していたら通ってしまう。
    const resolved = await resolve(answer({}), judge("supported", "supported"));
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["meaning_unchecked"]);
    expect(resolved.meaningUnavailable).toBeUndefined();
  });

  it.each([
    ["番号が0から始まっている", [{ n: 0, verdict: "unsupported" }]],
    [
      "1件多い",
      [
        { n: 1, verdict: "unsupported" },
        { n: 2, verdict: "unsupported" },
      ],
    ],
    ["空", []],
  ] as const)("「書かれていない」と返していても数え方がずれただけ（%s）で、意味を逆にした文が出ることはない", async (_, verdicts) => {
    const resolved = await resolve(
      answer({ answer: REVERSED }),
      judgeReturning({ verdicts: [...verdicts] })
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.inspection?.problems.some(isMeaningProblem)).toBe(true);
  });
});

describe("resolveAnswerWithMeaningCheck（「資料の中身を言っていない」とされた文）", () => {
  const withExtra = (extra: string) =>
    answer({ answer: `${PLAIN}${extra}`, citations: [RULES_CITATION] });

  it("決まった言い回しだけの文は出す", async () => {
    const resolved = await resolve(
      withExtra("これは案の段階で、決まったものではありません。"),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("answered");
  });

  it("ことわる文に見せかけた作り話を「中身を言っていない文」とされても、言葉の重なりで止める", async () => {
    const resolved = await resolve(
      withExtra(
        "区が住民との約束を破ったことについての判断は、お答えできません。"
      ),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics[0]).toMatch(/^sentence_overlap \d+\/\d+$/);
  });

  it("短い作り話（1文ごとの割合を見ない長さ）も、こうした文ぜんたいの割合で止める", async () => {
    // 「工事は中止です。」は、漢字・カタカナをふくむ2字の組が5つで、1文ごとの割合は見ない。
    const resolved = await resolve(
      withExtra("工事は中止です。"),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual([
      expect.stringMatching(/^answer_overlap \d+\/\d+$/),
    ]);
  });

  it("決まった言い回しの短いことわりは、1つだけでも出す", async () => {
    for (const caveat of [
      "これは案の段階です。",
      "決まったものではありません。",
      "これは所有者の想定です。",
    ]) {
      const resolved = await resolve(
        withExtra(caveat),
        judge("supported", "no_claim")
      );
      expect(resolved.answer.status, caveat).toBe("answered");
    }
  });

  it("短い作り話を重ねても止める", async () => {
    const resolved = await resolve(
      withExtra("すでに決定済みです。区も認めています。安全です。"),
      judge("supported", "no_claim", "no_claim", "no_claim")
    );
    expect(resolved.answer.status).toBe("withheld");
  });

  it("ひらがなだけの短い文は、言葉の重なりでは数えられない（検査役の判定だけが頼り）", async () => {
    const resolved = await resolve(
      withExtra("うそです。"),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("answered");
  });
});

describe("resolveAnswerWithMeaningCheck（「今回探した箇所には見当たりませんでした」の文）", () => {
  const withAbsence = (absence: string) =>
    answer({
      answer: `区は、影響評価を実施する予定はないとしています。${absence}`,
    });
  /** 質問の言葉を別の言葉でことわった文。質問を照らし先に入れても、言葉の重なりは5割に届かない。 */
  const ABSENCE =
    "まわりへの負担を数字で見積もった結果は、今回探した箇所には見当たりませんでした。";

  it("検査役が「資料の中身を言っていない」とすれば、質問とちがう言葉でことわっていても出す", async () => {
    const resolved = await resolve(
      withAbsence(ABSENCE),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("answered");
  });

  it("検査役を呼べなかったときは、言葉の重なりで止める", async () => {
    const resolved = await resolve(withAbsence(ABSENCE), unavailable());
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics[0]).toMatch(/^sentence_overlap \d+\/\d+$/);
  });

  it("検査役が「書かれていない」としたら（資料に無い話を、あったこととして入れている）、止める", async () => {
    const resolved = await resolveAnswerWithMeaningCheck(
      withAbsence(
        "区が住民との約束を破った理由は、今回探した箇所には見当たりませんでした。"
      ),
      { ...context, question: "区が住民との約束を破ったのは、なぜですか？" },
      judge("supported", "unsupported").checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["meaning 1/2"]);
  });

  it("ことわりのあとに別の話を続けた文は、ことわりの文として扱わず、言葉の重なりで見る", async () => {
    const resolved = await resolve(
      withAbsence(
        "今回探した箇所には見当たりませんでしたが、住民団体は工事の差し止めを求めて裁判所に提訴しています。"
      ),
      judge("supported", "no_claim")
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics[0]).toMatch(/^sentence_overlap \d+\/\d+$/);
  });

  it("資料の言葉で書いた別の話とことわりをまぜた文は、機械では止まらない（検査役の判定だけが頼り）", async () => {
    // 資料は「実施する予定はありません」。検査役への指示文では、こうした文を「中身を言っていない」としないよう伝えている。
    const mixed =
      "区は影響評価を実施しましたが、その結果は、今回探した箇所には見当たりませんでした。";
    const missed = await resolve(
      withAbsence(mixed),
      judge("supported", "no_claim")
    );
    expect(missed.answer.status).toBe("answered");
    const caught = await resolve(
      withAbsence(mixed),
      judge("supported", "unsupported")
    );
    expect(caught.answer.status).toBe("withheld");
  });

  it("質問に書かれた数字は、ことわるだけの文の中でだけ使ってよい", async () => {
    const asked = { ...context, question: "高さ60mって本当？" };
    const { checkMeaning } = judge("supported", "no_claim");
    const refusal = await resolveAnswerWithMeaningCheck(
      withAbsence(
        "高さ60mという数字は、今回探した箇所には見当たりませんでした。"
      ),
      asked,
      checkMeaning
    );
    expect(refusal.answer.status).toBe("answered");
    const smuggled = await resolveAnswerWithMeaningCheck(
      withAbsence(
        "今回読んだ箇所に細かい説明はないものの、高さ60mの建物が建つ計画です。"
      ),
      asked,
      checkMeaning
    );
    expect(smuggled.answer.status).toBe("withheld");
    expect(smuggled.diagnostics).toEqual(["number 1件"]);
  });
});

describe("resolveAnswerWithMeaningCheck（検査役に渡すもの）", () => {
  it("答えの文を1文ずつと、引用した箇所だけを渡す（引用していない箇所は渡さない）", async () => {
    const reviewer = judge("supported", "supported");
    await resolve(
      answer({
        answer:
          "区は、影響評価を実施する予定はないとしています。\n理由は、法令上、義務付けられていないことです。",
      }),
      reviewer
    );
    expect(reviewer.calls).toEqual([
      {
        sentences: [
          "区は、影響評価を実施する予定はないとしています。",
          "理由は、法令上、義務付けられていないことです。",
        ],
        cited: [impact],
      },
    ]);
  });

  it("評価をことわる決まった1文は、検査役に渡さず、判定の数にも入れない", async () => {
    const reviewer = judge("supported");
    const resolved = await resolve(
      answer({
        answer: `${PLAIN}${NO_JUDGEMENT_SENTENCE}`,
        citations: [RULES_CITATION],
      }),
      reviewer
    );
    expect(reviewer.calls[0].sentences).toEqual([PLAIN]);
    expect(resolved.answer.status).toBe("answered");
  });

  it("決まった1文が真ん中にあっても、判定は前後の文と正しく結ぶ", async () => {
    const fabricated = "そのため、心配する必要はありません。";
    const resolved = await resolve(
      answer({ answer: `${GROUNDED}${NO_JUDGEMENT_SENTENCE}${fabricated}` }),
      judge("supported", "unsupported")
    );
    expect(resolved.inspection?.problems).toEqual([
      { code: "meaning", measure: "1/2", sentences: [fabricated] },
    ]);
  });

  it("同じ箇所を2回引用していても、その箇所は1回だけ渡す", async () => {
    const reviewer = judge("supported");
    await resolve(
      answer({
        citations: [
          IMPACT_CITATION,
          {
            passageId: "d1-p17",
            quote: "法令上、影響評価の実施が義務付けられていないこと",
          },
        ],
      }),
      reviewer
    );
    expect(reviewer.calls[0].cited).toEqual([impact]);
  });
});

describe("resolveAnswerWithMeaningCheck（検査役にかけないもの）", () => {
  it.each([
    [
      "引用した箇所に無い数字がある答え",
      answer({ answer: "高さは60mまで認められます。" }),
      ["number 1件"],
    ],
    [
      "資料ぜんたいに無いと言い切った答え",
      answer({ answer: "資料には、影響評価のことは書かれていません。" }),
      ["absence_claim"],
    ],
    [
      "引用が資料と合わない答え",
      answer({
        citations: [
          { passageId: "d1-p17", quote: "影響評価を実施する予定です" },
        ],
      }),
      ["no_citation 0/1", "ward_attribution", "citation not_in_passage"],
    ],
    [
      "質問を「はい」で受けた答え",
      answer({ answer: `はい、そのとおりです。${GROUNDED}` }),
      ["yes_no_reply"],
    ],
  ])("%sは、機械の検査で止め、検査役にかけない", async (_, model, diagnostics) => {
    const reviewer = judge("supported", "supported");
    const resolved = await resolve(model, reviewer);
    expect(reviewer.calls).toHaveLength(0);
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(diagnostics);
  });

  it.each([
    "not_found",
    "no_opinion",
    "out_of_scope",
  ] as const)("決まった言葉で返すもの（%s）は、検査役にかけない", async (kind) => {
    const reviewer = judge("supported");
    const resolved = await resolve(
      answer({ kind, answer: "", citations: [] }),
      reviewer
    );
    expect(reviewer.calls).toHaveLength(0);
    expect(resolved.answer.status).toBe(kind);
    expect(resolved.diagnostics).toEqual([]);
  });

  it("評価をことわる決まった1文だけの答えは、照らす文が無いので、検査役にかけずに出す", async () => {
    const reviewer = judge();
    const resolved = await resolve(
      answer({ answer: NO_JUDGEMENT_SENTENCE }),
      reviewer
    );
    expect(reviewer.calls).toHaveLength(0);
    expect(resolved.answer.status).toBe("answered");
  });
});
