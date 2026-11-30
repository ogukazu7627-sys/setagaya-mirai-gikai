import { describe, expect, it } from "vitest";
import { NO_JUDGEMENT_SENTENCE } from "./fixed-lines";
import {
  type CheckMeaning,
  MEANING_UNAVAILABLE,
  type MeaningCheckInput,
  readMeaningVerdicts,
  resolveAnswerWithMeaningCheck,
  sameVerdictForAll,
} from "./meaning-check";
import type { ResolveContext } from "./resolve-answer";
import type { MeaningVerdict, ModelAnswer } from "./schemas";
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

function answer(overrides: Partial<ModelAnswer>): ModelAnswer {
  return {
    kind: "answer",
    answer:
      "区は地区計画策定の検討段階において、影響評価を実施する予定はありません。",
    citations: [IMPACT_CITATION],
    searchQueries: [],
    ...overrides,
  };
}

/** 決まった判定を返す検査役。渡されたものを calls に残す。 */
function judge(...verdicts: MeaningVerdict[]) {
  const calls: MeaningCheckInput[] = [];
  const checkMeaning: CheckMeaning = async (input) => {
    calls.push(input);
    return {
      verdicts: verdicts.map((verdict, index) => ({ n: index + 1, verdict })),
    };
  };
  return { checkMeaning, calls };
}

const unavailable: CheckMeaning = async () => null;

/** 資料の言葉のまま、肯定と否定を逆にした文。言葉の重なりは 1.00 になる。 */
const REVERSED =
  "区は地区計画策定の検討段階において、影響評価を実施する予定です。";
/** やさしい言葉に言いかえた文。言葉の重なりは5割に届かない。 */
const PLAIN = "高さの上限は、基本は今と同じ10mのままです。";

describe("readMeaningVerdicts（検査役の返事を、文の並びどおりの判定にする）", () => {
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

  it("文の数と合わない返事は、検査できなかったものとして扱う", () => {
    expect(
      readMeaningVerdicts({ verdicts: [{ n: 1, verdict: "supported" }] }, 2)
    ).toBeNull();
    expect(
      readMeaningVerdicts(sameVerdictForAll(3, "supported"), 2)
    ).toBeNull();
  });

  it("番号が欠けていたり、同じ番号が重なっていたりする返事も、検査できなかったものとして扱う", () => {
    expect(
      readMeaningVerdicts(
        {
          verdicts: [
            { n: 1, verdict: "supported" },
            { n: 1, verdict: "supported" },
          ],
        },
        2
      )
    ).toBeNull();
    expect(
      readMeaningVerdicts(
        {
          verdicts: [
            { n: 0, verdict: "supported" },
            { n: 1, verdict: "supported" },
          ],
        },
        2
      )
    ).toBeNull();
  });

  it("返事が無ければ null を返す", () => {
    expect(readMeaningVerdicts(null, 1)).toBeNull();
  });
});

describe("resolveAnswerWithMeaningCheck（意味の検査で止める）", () => {
  it("資料の言葉のまま意味を逆にした文は、言葉の重なりでは止まらないが、意味の検査で止まる", async () => {
    // 意味の検査をかけられなければ、この文は通ってしまう（言葉の重なりは 1.00）。
    const byOverlap = await resolveAnswerWithMeaningCheck(
      answer({ answer: REVERSED }),
      context,
      unavailable
    );
    expect(byOverlap.answer.status).toBe("answered");

    const { checkMeaning } = judge("unsupported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({ answer: REVERSED }),
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.answer.text).not.toContain("予定です");
    expect(resolved.diagnostics).toEqual(["meaning 1/1"]);
  });

  it("1文でも「書かれていない」とされたら、答えぜんたいを止め、外れた文を書き直しの材料に残す", async () => {
    const fabricated = "そのため、交通への影響を心配する必要はありません。";
    const { checkMeaning } = judge("supported", "unsupported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer: `区は、影響評価を実施する予定はないとしています。${fabricated}`,
      }),
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["meaning 1/2"]);
    expect(resolved.inspection?.problems).toEqual([
      { code: "meaning", measure: "1/2", values: [fabricated] },
    ]);
    // 画面には、AIが根拠に選んだ資料の文を見せる。
    expect(resolved.answer.related[0].passageId).toBe("d1-p17");
  });

  it("検査の結果には、答えの中身を入れない", async () => {
    const { checkMeaning } = judge("unsupported");
    const { diagnostics } = await resolveAnswerWithMeaningCheck(
      answer({ answer: REVERSED }),
      context,
      checkMeaning
    );
    expect(JSON.stringify(diagnostics)).not.toMatch(/影響|予定/);
  });
});

describe("resolveAnswerWithMeaningCheck（やさしい言いかえを通す）", () => {
  const plain = answer({ answer: PLAIN, citations: [RULES_CITATION] });

  it("意味の検査が「書かれている」とした文は、言葉の重なりが小さくても出す", async () => {
    const { checkMeaning } = judge("supported");
    const resolved = await resolveAnswerWithMeaningCheck(
      plain,
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("answered");
    expect(resolved.answer.text).toBe(PLAIN);
    expect(resolved.diagnostics).toEqual([]);
  });

  it("意味の検査をかけられなかったときは、言葉の重なりで判定し、そのことを検査の結果に残す", async () => {
    const resolved = await resolveAnswerWithMeaningCheck(
      plain,
      context,
      unavailable
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual([
      expect.stringMatching(/^sentence_overlap \d+\/\d+$/),
      expect.stringMatching(/^answer_overlap \d+\/\d+$/),
      MEANING_UNAVAILABLE,
    ]);
  });

  it("意味の検査をかけられなくても、資料の言葉で書いた答えは出す（かけられなかったことは残す）", async () => {
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({}),
      context,
      unavailable
    );
    expect(resolved.answer.status).toBe("answered");
    expect(resolved.diagnostics).toEqual([MEANING_UNAVAILABLE]);
  });

  it("検査役の返事が文の数と合わなければ、かけられなかったものとして、言葉の重なりで判定する", async () => {
    const { checkMeaning } = judge("supported", "supported");
    const resolved = await resolveAnswerWithMeaningCheck(
      plain,
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toContain(MEANING_UNAVAILABLE);
  });
});

describe("resolveAnswerWithMeaningCheck（「資料の中身を言っていない」とされた文）", () => {
  it("決まった言い回しだけの文は出す", async () => {
    const { checkMeaning } = judge("supported", "no_claim");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer: `${PLAIN}これは案の段階で、決まったものではありません。`,
        citations: [RULES_CITATION],
      }),
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("answered");
  });

  it("作り話を「中身を言っていない文」とされても、言葉の重なりで止める", async () => {
    const { checkMeaning } = judge("supported", "no_claim");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer: `${PLAIN}区が住民との約束を破ったことについての判断は、お答えできません。`,
        citations: [RULES_CITATION],
      }),
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual([
      expect.stringMatching(/^sentence_overlap \d+\/\d+$/),
    ]);
  });
});

describe("resolveAnswerWithMeaningCheck（「今回探した箇所には見当たりませんでした」の文）", () => {
  /** 質問の言葉を別の言葉でことわった文。質問を照らし先に入れても、言葉の重なりは5割に届かない。 */
  const ABSENCE =
    "まわりへの負担を数字で見積もった結果は、今回探した箇所には見当たりませんでした。";
  const withAbsence = answer({
    answer: `区は、影響評価を実施する予定はないとしています。${ABSENCE}`,
  });

  it("検査役が「資料の中身を言っていない」とすれば、質問とちがう言葉でことわっていても出す", async () => {
    const { checkMeaning } = judge("supported", "no_claim");
    const resolved = await resolveAnswerWithMeaningCheck(
      withAbsence,
      context,
      checkMeaning
    );
    expect(resolved.answer.status).toBe("answered");
  });

  it("意味の検査をかけられなかったときは、言葉の重なりで止める", async () => {
    const resolved = await resolveAnswerWithMeaningCheck(
      withAbsence,
      context,
      unavailable
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics[0]).toMatch(/^sentence_overlap \d+\/\d+$/);
  });

  it("検査役が「書かれていない」としたら（資料に無い話を、あったこととして入れている）、止める", async () => {
    const { checkMeaning } = judge("supported", "unsupported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer:
          "区は、影響評価を実施する予定はないとしています。区が住民との約束を破った理由は、今回探した箇所には見当たりませんでした。",
      }),
      { ...context, question: "区が住民との約束を破ったのは、なぜですか？" },
      checkMeaning
    );
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["meaning 1/2"]);
  });

  it("質問に書かれた数字は、ことわる文の中でだけ使ってよい（意味の検査のあとも変わらない）", async () => {
    const { checkMeaning } = judge("supported", "no_claim");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer:
          "区は、影響評価を実施する予定はないとしています。高さ60mという数字は、今回探した箇所には見当たりませんでした。",
      }),
      { ...context, question: "高さ60mって本当？" },
      checkMeaning
    );
    expect(resolved.answer.status).toBe("answered");
  });
});

describe("resolveAnswerWithMeaningCheck（検査役に渡すもの）", () => {
  it("答えの文を1文ずつと、引用した箇所だけを渡す（引用していない箇所は渡さない）", async () => {
    const { checkMeaning, calls } = judge("supported", "supported");
    await resolveAnswerWithMeaningCheck(
      answer({
        answer:
          "区は、影響評価を実施する予定はないとしています。\n理由は、法令上、義務付けられていないことです。",
      }),
      context,
      checkMeaning
    );
    expect(calls).toEqual([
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
    const { checkMeaning, calls } = judge("supported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({
        answer: `${PLAIN}${NO_JUDGEMENT_SENTENCE}`,
        citations: [RULES_CITATION],
      }),
      context,
      checkMeaning
    );
    expect(calls[0].sentences).toEqual([PLAIN]);
    expect(resolved.answer.status).toBe("answered");
  });

  it("同じ箇所を2回引用していても、その箇所は1回だけ渡す", async () => {
    const { checkMeaning, calls } = judge("supported");
    await resolveAnswerWithMeaningCheck(
      answer({
        citations: [
          IMPACT_CITATION,
          {
            passageId: "d1-p17",
            quote: "法令上、影響評価の実施が義務付けられていないこと",
          },
        ],
      }),
      context,
      checkMeaning
    );
    expect(calls[0].cited).toEqual([impact]);
  });
});

describe("resolveAnswerWithMeaningCheck（機械の検査を先にかける）", () => {
  it("機械の検査で外れた答えは、意味の検査にかけずに止める", async () => {
    const { checkMeaning, calls } = judge("supported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({ answer: "高さは60mまで認められます。" }),
      context,
      checkMeaning
    );
    expect(calls).toHaveLength(0);
    expect(resolved.answer.status).toBe("withheld");
    expect(resolved.diagnostics).toEqual(["number 1件"]);
  });

  it("検査役が「書かれている」としても、引用した箇所に無い数字は機械で止める", async () => {
    // 機械の検査は、意味の検査のあとにも同じものをかけている。
    const { checkMeaning } = judge("supported");
    const resolved = await resolveAnswerWithMeaningCheck(
      answer({ answer: "高さは60mまで認められます。" }),
      context,
      checkMeaning
    );
    expect(
      resolved.inspection?.problems.map((problem) => problem.code)
    ).toEqual(["number"]);
  });

  it("資料ぜんたいに無いという言い切り・引用の合わない答えも、意味の検査にかけない", async () => {
    const { checkMeaning, calls } = judge("supported");
    for (const model of [
      answer({ answer: "資料には、影響評価のことは書かれていません。" }),
      answer({
        citations: [
          { passageId: "d1-p17", quote: "影響評価を実施する予定です" },
        ],
      }),
    ]) {
      const resolved = await resolveAnswerWithMeaningCheck(
        model,
        context,
        checkMeaning
      );
      expect(resolved.answer.status).toBe("withheld");
    }
    expect(calls).toHaveLength(0);
  });

  it("決まった言葉で返すもの（資料に無い・意見は言わない・関係ない質問）は、意味の検査にかけない", async () => {
    const { checkMeaning, calls } = judge("supported");
    for (const kind of ["not_found", "no_opinion", "out_of_scope"] as const) {
      const resolved = await resolveAnswerWithMeaningCheck(
        answer({ kind, answer: "", citations: [] }),
        context,
        checkMeaning
      );
      expect(resolved.answer.status).toBe(kind);
      expect(resolved.diagnostics).toEqual([]);
    }
    expect(calls).toHaveLength(0);
  });
});
