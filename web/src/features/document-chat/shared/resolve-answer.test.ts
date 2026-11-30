import { describe, expect, it } from "vitest";
import {
  NO_JUDGEMENT_SENTENCE,
  NO_OPINION_LINE,
  NOT_FOUND_LINE,
  NOTHING_RELATED_LINE,
  WITHHELD_LINE,
} from "./fixed-lines";
import {
  ANSWER_LIMITS,
  claimsAbsenceFromAllDocuments,
  excerptOf,
  inspectAnswer,
  inspectCitations,
  inspectMechanically,
  inspectUnchecked,
  inspectWithMeaning,
  inspectWithOverlap,
  quoteInFullSentence,
  type ResolveContext,
  resolveAnswer,
  resolveAnswerWithDiagnostics,
  resolveGenerationFailure,
  resolveInspected,
  splitSentences,
  verifyCitations,
} from "./resolve-answer";
import type { ModelAnswer } from "./schemas";
import {
  spanOf,
  TABLE_ROWS,
  testDocument,
  testPassage,
  testTablePassage,
} from "./test-helpers";

const wall = testPassage({
  id: "d1-p30",
  page: 30,
  context: "①周辺市街地への配慮",
  text: "北東側\n・壁面の位置の制限を2.5mから15mに強化\n※第4回で示された所有者案を確認し確保できる距離を設定",
});
const units = testPassage({
  id: "d2-p2",
  docId: "d2",
  page: 2,
  context: "1．所有者からの当日の説明（概要）",
  text: "現時点では、住戸数は400戸程度、居住人口は1，000人程度になると想定しています。",
});
const map = testPassage({
  id: "d1-p31",
  page: 31,
  text: "〔図の中の文字〕\n壁面後退15m\n歩行者通路6m",
});

const context: ResolveContext = {
  subject: "駒沢一丁目1番地区（旧林愛作邸）の街づくり",
  question: "北側の建物はどのくらい離れますか？",
  provided: [wall, units, map],
  nearest: [wall, units],
  documents: [
    testDocument(),
    testDocument({
      id: "d2",
      title: "第4回意見交換会（令和8年8月2日・3日）開催記録",
      period: "令和8年8月",
      kind: "record",
    }),
  ],
};

function answer(overrides: Partial<ModelAnswer>): ModelAnswer {
  return {
    kind: "answer",
    answer:
      "令和8年11月の第5回意見交換会の配布資料では、北東側の壁面の位置の制限を、2.5mから15mに強化する案が示されています。",
    citations: [
      { passageId: "d1-p30", quote: "壁面の位置の制限を2.5mから15mに強化" },
    ],
    searchQueries: [],
    ...overrides,
  };
}

describe("verifyCitations", () => {
  it("渡した箇所にそのままある引用を、資料の側の文で返す", () => {
    expect(
      verifyCitations(
        [
          {
            passageId: "d1-p30",
            quote: "「壁面の位置の制限」を2.5mから15mに強化",
          },
        ],
        context.provided
      )
    ).toEqual([
      {
        passageId: "d1-p30",
        docId: "d1",
        page: 30,
        quote: "・壁面の位置の制限を2.5mから15mに強化",
        context: "①周辺市街地への配慮",
        fromImage: false,
      },
    ]);
  });

  it("id を書きまちがえていても、引用が渡した箇所の文にそのままあれば、その箇所の引用として認める", () => {
    const verified = verifyCitations(
      [{ passageId: "d9-p1", quote: "壁面の位置の制限を2.5mから15mに強化" }],
      context.provided
    );
    expect(verified.map((source) => [source.passageId, source.page])).toEqual([
      ["d1-p30", 30],
    ]);
  });

  it("id の箇所に無い引用でも、渡したほかの箇所にそのままあれば、見つかった箇所の引用として認める", () => {
    const verified = verifyCitations(
      [
        {
          passageId: "d1-p30",
          quote: "住戸数は400戸程度、居住人口は1，000人程度",
        },
      ],
      context.provided
    );
    expect(verified.map((source) => source.passageId)).toEqual(["d2-p2"]);
  });

  it("渡していない箇所にしか無い文は、id が何であっても認めない", () => {
    const notProvided = "公園は敷地の南側に新しく設ける案です";
    expect(
      verifyCitations(
        [
          { passageId: "d9-p1", quote: notProvided },
          { passageId: "d1-p30", quote: notProvided },
        ],
        context.provided
      )
    ).toEqual([]);
  });

  it("箇所に無い文（言いかえ・数字ちがい）は認めない", () => {
    expect(
      verifyCitations(
        [
          { passageId: "d1-p30", quote: "壁面の位置の制限を2.5mから20mに強化" },
          { passageId: "d1-p30", quote: "建物を敷地の境から15m離すことにした" },
        ],
        context.provided
      )
    ).toEqual([]);
  });

  it("短すぎる引用は根拠にしない", () => {
    expect(
      verifyCitations(
        [{ passageId: "d1-p30", quote: "15mに強化" }],
        context.provided
      )
    ).toEqual([]);
  });

  it("文字に起こすときの注記（〔 〕）をふくむ引用は認めない", () => {
    expect(
      verifyCitations(
        [{ passageId: "d1-p31", quote: "〔図の中の文字〕壁面後退15m" }],
        context.provided
      )
    ).toEqual([]);
  });

  it("引用の長さは、決まった範囲だけ認める", () => {
    const long = testPassage({ id: "d3-p1", text: "あ".repeat(400) });
    const quoteOf = (length: number) => [
      { passageId: "d3-p1", quote: "あ".repeat(length) },
    ];
    expect(
      verifyCitations(quoteOf(ANSWER_LIMITS.quoteMin - 1), [long])
    ).toEqual([]);
    expect(
      verifyCitations(quoteOf(ANSWER_LIMITS.quoteMin), [long])
    ).toHaveLength(1);
    expect(
      verifyCitations(quoteOf(ANSWER_LIMITS.quoteMax), [long])
    ).toHaveLength(1);
    expect(
      verifyCitations(quoteOf(ANSWER_LIMITS.quoteMax + 1), [long])
    ).toEqual([]);
  });

  it("箇所の id の前後に空白が付いていても、同じ箇所として扱う", () => {
    expect(
      verifyCitations(
        [
          {
            passageId: " d1-p30\n",
            quote: "壁面の位置の制限を2.5mから15mに強化",
          },
        ],
        context.provided
      )
    ).toHaveLength(1);
  });

  it("画像のページから起こした箇所の引用には、その印を付ける", () => {
    const image = testPassage({
      id: "d1-p40",
      text: "公園を旧林愛作邸をより近くから眺められる形状にする",
      fromImage: true,
    });
    expect(
      verifyCitations(
        [{ passageId: "d1-p40", quote: "より近くから眺められる形状にする" }],
        [image]
      )[0].fromImage
    ).toBe(true);
  });

  it("同じ文を指す引用は1つにまとめ、決まった数までにする", () => {
    const same = {
      passageId: "d1-p30",
      quote: "壁面の位置の制限を2.5mから15mに強化",
    };
    expect(verifyCitations([same, same], context.provided)).toHaveLength(1);
    // 同じ行の中の2か所を引用しても、見せる文は1つ。
    expect(
      verifyCitations(
        [
          { passageId: "d1-p30", quote: "第4回で示された所有者案を確認" },
          { passageId: "d1-p30", quote: "確保できる距離を設定" },
        ],
        context.provided
      )
    ).toHaveLength(1);
    const lines = Array.from(
      { length: ANSWER_LIMITS.sources + 2 },
      (_, index) => `これは${index}番めの行に書いた説明の文です。`
    );
    const many = testPassage({ id: "d4-p1", text: lines.join("\n") });
    expect(
      verifyCitations(
        lines.map((quote) => ({ passageId: "d4-p1", quote })),
        [many]
      )
    ).toHaveLength(ANSWER_LIMITS.sources);
  });
});

describe("inspectCitations（引用を認めなかった理由）", () => {
  const rejected = (passageId: string, quote: string, passages = [wall, map]) =>
    inspectCitations([{ passageId, quote }], passages).rejected;

  it("渡していない箇所の id で、引用も渡した箇所に無い", () => {
    expect(rejected("zz-p1", "壁面を20m後退させることにした")).toEqual([
      "unknown_id",
    ]);
  });

  it("短すぎる引用・長すぎる引用", () => {
    expect(rejected("d1-p30", "15mに強化")).toEqual(["too_short"]);
    expect(rejected("d1-p30", "壁面の位置の制限を強化".repeat(20))).toEqual([
      "too_long",
    ]);
  });

  it("箇所に無い文", () => {
    expect(rejected("d1-p30", "壁面を20m後退させることにした")).toEqual([
      "not_in_passage",
    ]);
  });

  it("文字に起こすときの注記をふくむ引用", () => {
    expect(rejected("d1-p31", "図の中の文字 壁面後退15m")).toEqual([
      "editorial_note",
    ]);
  });

  it("注記の内側だけの引用（かっこをふくまない）", () => {
    const callout = testPassage({
      id: "d1-p32",
      text: "〔吹き出し・周辺市街地への配慮〕見直し1：壁面の位置の制限を強化する",
    });
    expect(
      rejected("d1-p32", "吹き出し・周辺市街地への配慮", [callout])
    ).toEqual(["editorial_note"]);
  });

  it("否定の手前で切った引用", () => {
    const dropped = testPassage({
      id: "d1-p40",
      text: "東側方位別斜線制限を残す案は採用しないこととしました。",
    });
    expect(
      rejected("d1-p40", "東側方位別斜線制限を残す案は採用", [dropped])
    ).toEqual(["cut_before_negation"]);
  });

  it("認めた引用には、理由を付けない", () => {
    const inspected = inspectCitations(
      [
        { passageId: "d1-p30", quote: "壁面の位置の制限を2.5mから15mに強化" },
        { passageId: "d1-p30", quote: "壁面を20m後退させることにした" },
      ],
      [wall]
    );
    expect(inspected.verified.map((source) => source.passageId)).toEqual([
      "d1-p30",
    ]);
    expect(inspected.rejected).toEqual(["not_in_passage"]);
  });
});

describe("verifyCitations（表の行の引用）", () => {
  const table = testTablePassage();
  const sourceOf = (quote: string, passage = table) =>
    verifyCitations([{ passageId: passage.id, quote }], [passage])[0];

  it("列の見出しが分かっている行は、セルごとに、列の見出しを付けて返す", () => {
    expect(
      sourceOf("別表に示す要件に適合する場合は、25m").cells?.map(
        (cell) => cell.header
      )
    ).toEqual(["", "（仮称）旧林愛作邸地区", "（仮称）集合住宅地区"]);
  });

  it("画面に出す引用には、セルの区切り（|）を出さない", () => {
    expect(sourceOf("別表に示す要件に適合する場合は、25m").quote).toBe(
      "⑦建築物等の高さの最高限度 絶対高さ制限　・現在の制限のまま（10m）　・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m"
    );
  });

  it("列の見出しが分からない行は、セルごとには分けない", () => {
    const source = sourceOf("現在の制限のまま（150%）");
    expect(source.quote).toBe(
      "②建築物の容積率の最高限度　・現在の制限のまま（150%）"
    );
    expect(source.cells).toBeUndefined();
  });

  it("同じ行の別のセルを2回引用しても、根拠は1つにまとめる", () => {
    expect(
      verifyCitations(
        [
          { passageId: table.id, quote: "現在の制限のまま（10m）" },
          { passageId: table.id, quote: "別表に示す要件に適合する場合は、25m" },
        ],
        [table]
      )
    ).toHaveLength(1);
  });

  it("句点のある行でも、同じ行の別のセルの引用は、根拠を1つにまとめる", () => {
    // 文の切れ目で見ると2つの引用は別の文だが、見せるのは同じ行ぜんたい。
    const greenery = testPassage({
      id: "d1-p1-5",
      text: "⑧緑化 | ・既存樹木を保全する。 | ・緑化率の最低限度を定める。",
    });
    expect(
      verifyCitations(
        [
          { passageId: greenery.id, quote: "既存樹木を保全する" },
          { passageId: greenery.id, quote: "緑化率の最低限度を定める" },
        ],
        [greenery]
      )
    ).toHaveLength(1);
  });

  it("2つの行にまたがる引用も、セルの区切り（|）を出さない", () => {
    const source = sourceOf("（仮称）集合住宅地区 ②建築物の容積率の最高限度");
    expect(source.quote).toBe(
      "地区の区分　（仮称）旧林愛作邸地区　（仮称）集合住宅地区 ②建築物の容積率の最高限度　・現在の制限のまま（150%）"
    );
    expect(source.cells).toBeUndefined();
  });
});

describe("quoteInFullSentence（引用を文の切れ目まで広げる）", () => {
  const text =
    "区の考え方です。高さ60mとする案は採用しないこととしました。\n壁面の位置の制限は2.5mとします";

  it("文の途中だけを引用しても、その文の頭から句点までを見せる", () => {
    expect(quoteInFullSentence(text, spanOf(text, "案は採用しないこと"))).toBe(
      "高さ60mとする案は採用しないこととしました。"
    );
  });

  it("否定の手前で切った引用は認めない（意味が逆になるため）", () => {
    expect(
      quoteInFullSentence(text, spanOf(text, "高さ60mとする案は採用"))
    ).toBeNull();
  });

  it("句点の無い行は、行の終わりまでを見せる", () => {
    expect(quoteInFullSentence(text, spanOf(text, "制限は2.5m"))).toBe(
      "壁面の位置の制限は2.5mとします"
    );
  });

  it("広げた先に、文字に起こすときの注記（〔 〕）があれば、取りのぞいて見せる", () => {
    const noted =
      "〔吹き出し・周辺市街地への配慮〕見直し1：東側方位別斜線制限をなくすかわりに、壁面の位置の制限を強化〔両地区共通〕";
    const start = noted.indexOf("東側方位別斜線制限");
    expect(
      quoteInFullSentence(noted, {
        start,
        end: start + "東側方位別斜線制限をなくすかわりに".length,
      })
    ).toBe(
      "見直し1：東側方位別斜線制限をなくすかわりに、壁面の位置の制限を強化"
    );
  });

  it("文が長すぎるときは、AIが示した所だけを見せ、続きがあることを「…」で示す", () => {
    const long = `${"あ".repeat(300)}という説明があり、高さは25mとする案です。`;
    const start = long.indexOf("という説明");
    expect(
      quoteInFullSentence(long, {
        start,
        end: start + "という説明があり".length,
      })
    ).toBe("という説明があり…");
  });
});

describe("resolveAnswer", () => {
  it("引用も数字も資料にあれば、答えをそのまま出す", () => {
    const resolved = resolveAnswer(answer({}), context);
    expect(resolved.status).toBe("answered");
    expect(resolved.sources).toHaveLength(1);
    expect(resolved.related).toEqual([]);
  });

  it("引用がひとつも資料と合わなければ、答えを止めて近い箇所を見せる", () => {
    const resolved = resolveAnswer(
      answer({
        citations: [{ passageId: "d1-p30", quote: "壁面を20m後退させる" }],
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
    expect(resolved.text).toBe(WITHHELD_LINE);
    expect(resolved.sources).toEqual([]);
    expect(resolved.related.map((source) => source.passageId)).toEqual([
      "d1-p30",
      "d2-p2",
    ]);
  });

  it("引用した箇所に無い数字が答えにあれば、止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "北東側の壁面の位置の制限を2.5mから15mに強化する案で、建物は8階建てになります。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("引用していない箇所の数字は、渡した箇所にあっても根拠にしない", () => {
    const resolved = resolveAnswer(
      answer({
        answer: "壁面の位置の制限を15mに強化する案で、住戸数は400戸程度です。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("資料の名前と時期、質問に出てくる数字は、答えに書いてよい", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "第4回意見交換会（令和8年8月2日・3日）の開催記録では、所有者が、住戸数は400戸程度、居住人口は1,000人程度と説明しています。",
        citations: [
          {
            passageId: "d2-p2",
            quote: "住戸数は400戸程度、居住人口は1，000人程度",
          },
        ],
      }),
      { ...context, question: "何戸くらい建ちますか？" }
    );
    expect(resolved.status).toBe("answered");
  });

  it("質問に出てきた数字は、答えに書いてよい", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "140mという高さは、今回探した箇所には見当たりませんでした。壁面の位置の制限を2.5mから15mに強化する案は示されています。",
      }),
      { ...context, question: "140mのビルが建つのですか？" }
    );
    expect(resolved.status).toBe("answered");
  });

  it("質問に出てきた数字でも、引用がひとつも合わなければ答えは出さない", () => {
    const resolved = resolveAnswer(
      answer({
        answer: "140mのビルが建ちます。",
        citations: [
          { passageId: "d1-p30", quote: "140mのビルが建つ計画である" },
        ],
      }),
      { ...context, question: "140mのビルが建つのですか？" }
    );
    expect(resolved.status).toBe("withheld");
  });

  it("答えの前後の空白は落とす", () => {
    const resolved = resolveAnswer(
      answer({
        answer: "\n 壁面の位置の制限を2.5mから15mに強化する案です。 \n",
      }),
      context
    );
    expect(resolved.text).toBe(
      "壁面の位置の制限を2.5mから15mに強化する案です。"
    );
  });

  it("和暦を西暦で言いかえた年は、同じ年として認める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "2026年11月の配布資料では、壁面の位置の制限を2.5mから15mに強化する案が示されています。",
      }),
      context
    );
    expect(resolved.status).toBe("answered");
  });

  it("長すぎる答え、リンクを書いた答え、空の答えは止める", () => {
    const base = "壁面の位置の制限を2.5mから15mに強化する案です。";
    expect(
      resolveAnswer(answer({ answer: base.repeat(40) }), context).status
    ).toBe("withheld");
    expect(
      resolveAnswer(
        answer({ answer: `${base}くわしくは https://example.com へ。` }),
        context
      ).status
    ).toBe("withheld");
    expect(resolveAnswer(answer({ answer: "  " }), context).status).toBe(
      "withheld"
    );
  });

  it("資料に無いときは、決まった言葉と近い箇所を返す", () => {
    const resolved = resolveAnswer(
      answer({ kind: "not_found", answer: "", citations: [] }),
      context
    );
    expect(resolved).toMatchObject({
      status: "not_found",
      text: NOT_FOUND_LINE,
      sources: [],
    });
    expect(resolved.related).toHaveLength(2);
  });

  it("近い箇所は、決まった数までしか見せない", () => {
    const many = Array.from({ length: ANSWER_LIMITS.related + 2 }, (_, index) =>
      testPassage({ id: `d1-p${50 + index}`, text: `箇所${index}の文です。` })
    );
    const resolved = resolveAnswer(
      answer({ kind: "not_found", answer: "", citations: [] }),
      { ...context, nearest: many }
    );
    expect(resolved.related.map((source) => source.passageId)).toEqual(
      many.slice(0, ANSWER_LIMITS.related).map((passage) => passage.id)
    );
  });

  it("AIが書いた文は、資料に無いときには出さない", () => {
    const resolved = resolveAnswer(
      answer({ kind: "not_found", answer: "一般には、こうなります。" }),
      context
    );
    expect(resolved.text).toBe(NOT_FOUND_LINE);
  });

  it("探し直しを2回たのまれたら、見つからなかったものとして扱う", () => {
    expect(
      resolveAnswer(
        answer({
          kind: "search",
          answer: "",
          citations: [],
          searchQueries: ["a"],
        }),
        context
      ).status
    ).toBe("not_found");
  });

  it("意見を求められたとき・関係のない質問には、決まった言葉だけを返す", () => {
    expect(
      resolveAnswer(
        answer({ kind: "no_opinion", answer: "私は賛成です。" }),
        context
      )
    ).toEqual({
      status: "no_opinion",
      text: NO_OPINION_LINE,
      sources: [],
      related: [],
    });
    const out = resolveAnswer(answer({ kind: "out_of_scope" }), context);
    expect(out.status).toBe("out_of_scope");
    expect(out.text).toContain(context.subject);
    expect(out.related).toEqual([]);
  });
});

describe("resolveAnswer（止めたときに見せる箇所）", () => {
  // 引用は資料と合っているが、引用した箇所に無い数字（8階建て）を書いた答え。
  const ungrounded = answer({
    answer: "住戸数は400戸程度で、建物は8階建てになります。",
    citations: [{ passageId: "d2-p2", quote: "住戸数は400戸程度" }],
  });

  it("AIが根拠に選んだ資料の文を先に見せ、そのあとに質問に近い箇所を足す", () => {
    const resolved = resolveAnswer(ungrounded, context);
    expect(resolved.status).toBe("withheld");
    expect(resolved.text).toBe(WITHHELD_LINE);
    expect(resolved.sources).toEqual([]);
    // 近い順では壁面の箇所（d1-p30）が先だが、AIが選んだ住戸数の箇所を先にする。同じ箇所は重ねない。
    expect(resolved.related.map((source) => source.passageId)).toEqual([
      "d2-p2",
      "d1-p30",
    ]);
    expect(resolved.related[0].quote).toBe(
      "現時点では、住戸数は400戸程度、居住人口は1，000人程度になると想定しています。"
    );
  });

  it("見せるのは資料の文だけで、止めた答えの文は入れない", () => {
    const resolved = resolveAnswer(ungrounded, context);
    const shown = JSON.stringify(resolved);
    expect(shown).not.toContain("8階建て");
    for (const source of resolved.related) {
      const passage = context.provided.find(
        (item) => item.id === source.passageId
      );
      expect(passage?.text.replace(/\s+/g, " ")).toContain(
        source.quote.replace(/…$/, "")
      );
    }
  });

  it("AIが選んだ箇所が、近い箇所として見せる数より多くても、確かめたものは全部見せる", () => {
    const lines = [
      "東側の壁面の位置の制限を強化します。",
      "北側凸状部分を空地に指定します。",
      "公園を旧林愛作邸の近くに配置します。",
      "周辺交通環境への配慮は次回に説明します。",
    ];
    const passages = lines.map((text, index) =>
      testPassage({ id: `d1-p${index + 50}`, page: index + 50, text })
    );
    const resolved = resolveAnswer(
      answer({
        answer: "見直しは4つで、建物は8階建てになります。",
        citations: passages.map((passage) => ({
          passageId: passage.id,
          quote: passage.text,
        })),
      }),
      { ...context, provided: passages, nearest: passages }
    );
    expect(resolved.status).toBe("withheld");
    expect(resolved.related.map((source) => source.passageId)).toEqual(
      passages.map((passage) => passage.id)
    );
    expect(resolved.related.length).toBeGreaterThan(ANSWER_LIMITS.related);
  });
});

describe("resolveAnswer（表が前の箇所から続いている箇所）", () => {
  // 見出しの行は前の箇所にあり、この箇所の本文には無い。
  const continued = testPassage({
    id: "d1-p1-4",
    text: TABLE_ROWS.height,
    tableHeaders: [TABLE_ROWS.header],
  });
  const tableContext = {
    ...context,
    question: "高さの制限はどうなりますか？",
    provided: [continued],
    nearest: [continued],
  };

  it("止めたときに見せる近い箇所は、頭の1行を、列の見出しを付けて見せる", () => {
    const resolved = resolveAnswer(
      answer({ answer: "資料にない数字は9999mです。", citations: [] }),
      tableContext
    );
    expect(resolved.status).toBe("withheld");
    expect(resolved.related[0].quote).toBe(
      "⑦建築物等の高さの最高限度 絶対高さ制限　・現在の制限のまま（10m）　・基本は、現在の制限のまま（10m）・別表に示す要件に適合する場合は、25m"
    );
    expect(resolved.related[0].cells?.map((cell) => cell.header)).toEqual([
      "",
      "（仮称）旧林愛作邸地区",
      "（仮称）集合住宅地区",
    ]);
  });

  it("列の名前で書いた答えは、見出しの行が本文に無くても、根拠のある答えとして出す", () => {
    const model = answer({
      answer: "（仮称）旧林愛作邸地区は、現在の制限のまま（10m）です。",
      citations: [{ passageId: "d1-p1-4", quote: "現在の制限のまま（10m）" }],
    });
    expect(resolveAnswer(model, tableContext).status).toBe("answered");
    // 見出しの一覧に無い箇所では、列の名前は資料の言葉として数えない。
    const plain = { ...continued, tableHeaders: undefined };
    expect(
      resolveAnswer(model, {
        ...tableContext,
        provided: [plain],
        nearest: [plain],
      }).status
    ).toBe("withheld");
  });
});

describe("resolveAnswerWithDiagnostics（どの検査で止めたか）", () => {
  it("出した答えと、決まった言葉の返事には、何も付けない", () => {
    expect(
      resolveAnswerWithDiagnostics(answer({}), context).diagnostics
    ).toEqual([]);
    for (const kind of ["not_found", "no_opinion", "out_of_scope"] as const)
      expect(
        resolveAnswerWithDiagnostics(
          answer({ kind, answer: "", citations: [] }),
          context
        ).diagnostics
      ).toEqual([]);
  });

  it("引用した箇所に無い数字で止めたら、その検査の名前と件数を返す", () => {
    const { answer: resolved, diagnostics } = resolveAnswerWithDiagnostics(
      answer({
        answer:
          "北東側の壁面の位置の制限を2.5mから15mに強化する案で、建物は8階建てになります。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
    expect(diagnostics).toContain("number 1件");
  });

  it("引用が合わずに止めたら、認めなかった理由も返す", () => {
    const { diagnostics } = resolveAnswerWithDiagnostics(
      answer({
        citations: [{ passageId: "d1-p30", quote: "壁面を20m後退させる" }],
      }),
      context
    );
    expect(diagnostics).toContain("no_citation 0/1");
    expect(diagnostics).toContain("citation not_in_passage");
  });

  it("言葉がかけ離れた文で止めたら、重なりの割合を返す", () => {
    const { diagnostics } = resolveAnswerWithDiagnostics(
      answer({ answer: "区は、旧林愛作邸を取り壊すことを正式に決めました。" }),
      context
    );
    expect(diagnostics.join("\n")).toMatch(/sentence_overlap \d+\/\d+/);
  });

  it("答えの中身（文や数字）は、ひとつも入れない", () => {
    const { diagnostics } = resolveAnswerWithDiagnostics(
      answer({
        answer:
          "区は、旧林愛作邸を取り壊すことを正式に決めました。資料には、高さ60mの記載はありません。販売は令和9年4月です。",
      }),
      context
    );
    expect(diagnostics.length).toBeGreaterThan(0);
    for (const line of diagnostics)
      expect(line).toMatch(/^[a-z_]+(?: [a-z_]+)?(?: \d+(?:\/\d+)?[件字]?)?$/);
  });

  it("意味の検査で止めたら、外れた文の数と確かめた文の数だけを返す", () => {
    const model = answer({
      answer:
        "北東側の壁面の位置の制限を、2.5mから15mに強化する案です。また、マンションの販売は来年の春に始まる見込みです。",
    });
    const { diagnostics } = resolveInspected(
      model,
      context,
      inspectWithMeaning(inspectMechanically(model, context), [
        "supported",
        "unsupported",
      ])
    );
    expect(diagnostics).toEqual(["meaning 1/2"]);
  });
});

describe("claimsAbsenceFromAllDocuments", () => {
  it("資料ぜんたいに無いと言い切る文を見つける", () => {
    for (const text of [
      "資料には、深沢ハウスについての記述はなく、比べることはできません。",
      "資料には、総事業費は書かれていません。",
      "区の資料に、税金の金額の記載はありません。",
      "資料の中に、その数字は見当たりません。",
      "資料では、建物の階数は書かれていません。",
      "資料には、総事業費は記載されていません。",
      "資料には、その点は明記されていません。",
      "どの資料にも、交通量の調査は書かれていない。",
      "区の公式資料に、その情報はございません。",
      "資料には、建物の見た目についての記載はありません。",
      "資料には、開発の範囲の外の道路についての説明はありません。",
    ])
      expect(claimsAbsenceFromAllDocuments(text), text).toBe(true);
  });

  it("書かれていることと、無いことが同じ文に混ざっていても、言い切りとして止める", () => {
    expect(
      claimsAbsenceFromAllDocuments(
        "資料には25mと書かれていますが、階数は書かれていません。"
      )
    ).toBe(true);
  });

  it("「！」で終わる文も、1つの文として見る", () => {
    expect(
      claimsAbsenceFromAllDocuments("資料には、その数字は書かれていません！")
    ).toBe(true);
  });

  it("読んだ範囲をことわっていれば、言い切りにはあたらない", () => {
    for (const text of [
      "今回探した箇所には、総事業費は見当たりませんでした。",
      "渡された資料には、交通量の調査結果は書かれていません。",
      "今回確かめた箇所の資料には、総事業費は記載されていません。",
    ])
      expect(claimsAbsenceFromAllDocuments(text), text).toBe(false);
  });

  it("資料に書かれていることを伝える文は、あたらない", () => {
    for (const text of [
      "令和8年8月の開催記録では、区は「25m以上の高さを認めているのでもありません」と説明しています。",
      "資料によると、容積率の上限は緩和しないとされています。",
      "資料によれば、文化財の指定はまだ示されていません。",
      "区の資料により、高さの案が示されていません、という意見が出ています。",
      "配布資料には、25mとする場合の7つの要件が書かれています。",
    ])
      expect(claimsAbsenceFromAllDocuments(text), text).toBe(false);
  });
});

describe("resolveAnswer（資料に無いという言い切り）", () => {
  it("引用が合っていても、資料ぜんたいに無いと言い切った答えは止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "資料には、建物の階数は書かれていません。壁面の位置の制限を2.5mから15mに強化する案は示されています。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });
});

// resolveAnswer は、機械の検査と言葉の重なりで判定する。
// 本番では、検査役を呼べなかったときにこの判定になる（呼べたときの判定は meaning-check.test.ts）。
describe("resolveAnswer（引用と関係のない話を止める）", () => {
  it("引用は合っていても、答えの言葉が引用した箇所とかけ離れていれば止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer: "区は、旧林愛作邸を取り壊すことを正式に決めました。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("資料の言葉で書いた文に、関係のない文を足しても止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "北東側の壁面の位置の制限を、2.5mから15mに強化する案です。また、マンションの販売は来年の春に始まる見込みです。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("利用者が質問に書いた数字を、資料の数字のように言い直した答えは止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "壁面の位置の制限は強化され、高さは60mまで認められることが決まっています。",
      }),
      { ...context, question: "高さ60mって本当？" }
    );
    expect(resolved.status).toBe("withheld");
  });

  it("「見当たりません」の形を借りて、質問の数字を資料の話のように書いた答えは止める", () => {
    for (const text of [
      "今回読んだ箇所に細かい説明はないものの、高さ60mの建物が建つ計画です。",
      "今回探した箇所には見当たりませんでしたが、高さは60mまで認められます。",
    ]) {
      const resolved = resolveAnswerWithDiagnostics(
        answer({
          answer: `壁面の位置の制限を2.5mから15mに強化する案です。${text}`,
        }),
        { ...context, question: "高さ60mって本当？" }
      );
      expect(resolved.answer.status, text).toBe("withheld");
      expect(resolved.diagnostics, text).toContain("number 1件");
    }
  });

  it("漢数字に書きかえた、資料に無い数は止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "壁面の位置の制限を強化する案で、建物の高さは六十メートルまで認められます。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("資料に無い「第◯回」は止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "第9回意見交換会の配布資料では、壁面の位置の制限を2.5mから15mに強化する案が示されています。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("資料にある年と月を組みかえた日付は止める", () => {
    const passage = testPassage({
      id: "d1-p8",
      text: "令和7年3月に、保存範囲についての説明会を開催しました。",
    });
    const resolved = resolveAnswer(
      answer({
        answer: "令和8年3月に、保存範囲についての説明会を開催しました。",
        citations: [
          {
            passageId: "d1-p8",
            quote: "保存範囲についての説明会を開催しました",
          },
        ],
      }),
      { ...context, provided: [passage] }
    );
    expect(resolved.status).toBe("withheld");
  });

  it("「www.」で始まるリンクも止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "壁面の位置の制限を2.5mから15mに強化する案です。くわしくは www.example.com へ。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });
});

describe("resolveAnswer（評価を求める言葉が混ざった質問）", () => {
  it("事実は資料から答え、評価の部分を決まった文でことわった答えは出す", () => {
    const resolved = resolveAnswer(
      answer({
        answer: `北東側の壁面の位置の制限を、2.5mから15mに強化する案です。${NO_JUDGEMENT_SENTENCE}`,
      }),
      context
    );
    expect(resolved.status).toBe("answered");
  });

  it("ことわる文だけの答えは、根拠の引用が無ければ出さない", () => {
    const resolved = resolveAnswer(
      answer({ answer: NO_JUDGEMENT_SENTENCE, citations: [] }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });

  it("ことわる文に見せかけて、資料に無い話を足した答えは止める（決まった1文だけを認める）", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "北東側の壁面の位置の制限を、2.5mから15mに強化する案です。区が住民との約束を破ったことについての判断は、お答えできません。",
      }),
      context
    );
    expect(resolved.status).toBe("withheld");
  });
});

describe("resolveAnswer（だれの言葉か）", () => {
  const opinion = testPassage({
    id: "d2-p7",
    docId: "d2",
    context: "◆道路 ＞ ご意見及びご質問",
    role: "ご意見及びご質問",
    text: "区は、床面積の規模が現行の基準と同程度であることを理由に、大規模な影響は生じにくいとしています。資料はありますか。",
  });
  const ward = testPassage({
    id: "d2-p8",
    docId: "d2",
    context: "◆道路 ＞ 世田谷区の考え方",
    role: "世田谷区の考え方",
    text: "床面積の規模が現行の基準と同程度であることから、大規模な影響は生じにくいと考えています。",
  });
  const about = {
    answer:
      "区は、床面積の規模が現行の基準と同程度であることを理由に、大規模な影響は生じにくいとしています。",
  };

  it("参加者の意見だけを根拠に、区の説明のように書いた答えは止める", () => {
    const resolved = resolveAnswer(
      answer({
        ...about,
        citations: [
          { passageId: "d2-p7", quote: "大規模な影響は生じにくいとしています" },
        ],
      }),
      { ...context, provided: [opinion, ward] }
    );
    expect(resolved.status).toBe("withheld");
  });

  it("区の説明の箇所を根拠にしていれば、出す", () => {
    const resolved = resolveAnswer(
      answer({
        ...about,
        citations: [
          {
            passageId: "d2-p8",
            quote: "大規模な影響は生じにくいと考えています",
          },
        ],
      }),
      { ...context, provided: [opinion, ward] }
    );
    expect(resolved.status).toBe("answered");
  });

  it("参加者の意見を伝えたあとに「これは区の説明です」と言い足した答えは止める", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "床面積の規模が現行の基準と同程度であることから、大規模な影響は生じにくいとされています。これは区の説明です。",
        citations: [
          { passageId: "d2-p7", quote: "大規模な影響は生じにくいとしています" },
        ],
      }),
      { ...context, provided: [opinion, ward] }
    );
    expect(resolved.status).toBe("withheld");
  });

  it("参加者の意見として伝える文は、参加者の箇所だけを根拠にしてよい", () => {
    const resolved = resolveAnswer(
      answer({
        answer:
          "参加者からは、区は大規模な影響は生じにくいとしているが資料はあるのか、という質問が出ています。",
        citations: [
          { passageId: "d2-p7", quote: "大規模な影響は生じにくいとしています" },
        ],
      }),
      { ...context, provided: [opinion, ward] }
    );
    expect(resolved.status).toBe("answered");
  });
});

describe("splitSentences（答えを1文ずつに分ける）", () => {
  it("句点・感嘆符・疑問符と、改行で分ける", () => {
    expect(
      splitSentences(
        "次の2つです。\n・壁面の位置の制限\n・高さの最高限度！本当ですか？はい"
      )
    ).toEqual([
      "次の2つです。",
      "・壁面の位置の制限",
      "・高さの最高限度！",
      "本当ですか？",
      "はい",
    ]);
  });

  it("かぎかっこや丸かっこの中の句点では分けない（打ち消しだけの切れはしを作らない）", () => {
    expect(
      splitSentences(
        "区は「影響評価を実施する予定はありません。」とは説明していません。高さは25m（要件に適合する場合。）です。"
      )
    ).toEqual([
      "区は「影響評価を実施する予定はありません。」とは説明していません。",
      "高さは25m（要件に適合する場合。）です。",
    ]);
  });

  it("かっこが閉じられていなくても、行が変われば区切る", () => {
    expect(splitSentences("区は「予定はありません。\n次の文です。")).toEqual([
      "区は「予定はありません。",
      "次の文です。",
    ]);
  });
});

describe("inspectMechanically（機械の検査と、その次の検査に使う材料）", () => {
  it("資料と照らす文は、答えを1文ずつに分け、評価をことわる決まった1文を除いたもの", () => {
    const { sentences } = inspectMechanically(
      answer({
        answer: `壁面の位置の制限を強化する案です。${NO_JUDGEMENT_SENTENCE}\n・北東側は15m`,
      }),
      context
    );
    expect(sentences).toEqual([
      "壁面の位置の制限を強化する案です。",
      "・北東側は15m",
    ]);
  });

  it("決まった1文と一字でも違う文は、資料と照らす文に入れる", () => {
    const { sentences } = inspectMechanically(
      answer({
        answer: "大丈夫かどうかの判断は、このAIではお答えしていません。",
      }),
      context
    );
    expect(sentences).toHaveLength(1);
  });

  it("引用した箇所は、渡した順に、同じ箇所を1つにして返す（渡していない箇所は入らない）", () => {
    const { cited } = inspectMechanically(
      answer({
        citations: [
          { passageId: "d2-p2", quote: "住戸数は400戸程度" },
          { passageId: "d1-p30", quote: "壁面の位置の制限を2.5mから15mに強化" },
          { passageId: "d1-p30", quote: "第4回で示された所有者案を確認し" },
          { passageId: "x9-p9", quote: "渡していない箇所の文です" },
        ],
      }),
      context
    );
    expect(cited).toEqual([wall, units]);
  });

  it("数字と日付は見るが、言葉の重なりは見ない（次の検査にまかせる）", () => {
    const codes = (text: string) =>
      inspectMechanically(answer({ answer: text }), context).problems.map(
        (problem) => problem.code
      );
    expect(codes("区は、旧林愛作邸を取り壊すことを正式に決めました。")).toEqual(
      []
    );
    expect(codes("建物は8階建てになります。")).toEqual(["number"]);
    expect(codes("販売は令和9年4月に始まります。")).toEqual(["number", "date"]);
  });

  it("質問を「はい」「いいえ」「そのとおり」で受ける文を止める", () => {
    const codes = (text: string) =>
      inspectMechanically(answer({ answer: text }), context).problems.map(
        (problem) => problem.code
      );
    for (const text of [
      "はい、そのとおりです。壁面の位置の制限を2.5mから15mに強化する案です。",
      "いいえ。壁面の位置の制限を2.5mから15mに強化する案です。",
      "壁面の位置の制限を2.5mから15mに強化する案です。\nそのとおりです。",
      "・はい、強化する案です。",
    ])
      expect(codes(text), text).toContain("yes_no_reply");
    // 「はい」で始まるだけの言葉（配置・廃止）や、文の途中の「はい」は、あたらない。
    for (const text of [
      "はいち（配置）の案では、壁面の位置の制限を2.5mから15mに強化します。",
      "壁面の位置の制限を2.5mから15mに強化する案です。",
    ])
      expect(codes(text), text).not.toContain("yes_no_reply");
  });
});

describe("inspectWithOverlap・inspectWithMeaning・inspectUnchecked（機械の検査のあとの検査）", () => {
  const unrelated = answer({
    answer: "区は、旧林愛作邸を取り壊すことを正式に決めました。",
  });
  const mechanical = inspectMechanically(unrelated, context);

  it("言葉の重なりで見ると、引用と関係のない文は外れる", () => {
    expect(
      inspectWithOverlap(mechanical).problems.map((problem) => problem.code)
    ).toEqual(["sentence_overlap", "answer_overlap"]);
    // 省いたときの inspectAnswer は、これと同じ。
    expect(inspectAnswer(unrelated, context)).toEqual(
      inspectWithOverlap(mechanical)
    );
  });

  it("意味の検査で「書かれていない」とされた文を、外れた文として数える", () => {
    expect(inspectWithMeaning(mechanical, ["unsupported"]).problems).toEqual([
      { code: "meaning", measure: "1/1", sentences: [unrelated.answer] },
    ]);
  });

  it("意味の検査で「書かれている」とされた文は、言葉の重なりを見ない", () => {
    expect(inspectWithMeaning(mechanical, ["supported"]).problems).toEqual([]);
  });

  it("判定の足りない文は、確かめられていないので「書かれていない」と同じに扱う", () => {
    const model = answer({
      answer:
        "壁面の位置の制限を、2.5mから15mに強化する案です。北東側の話です。",
    });
    expect(
      inspectWithMeaning(inspectMechanically(model, context), ["supported"])
        .problems
    ).toEqual([
      { code: "meaning", measure: "1/2", sentences: ["北東側の話です。"] },
    ]);
  });

  it("機械の検査で外れた所は、意味の検査の判定を足しても残る", () => {
    const model = answer({ answer: "建物は8階建てになります。" });
    expect(
      inspectWithMeaning(inspectMechanically(model, context), [
        "supported",
      ]).problems.map((problem) => problem.code)
    ).toEqual(["number"]);
  });

  it("検査役の返事を文と結べなかったときは、そのことを外れとして足す", () => {
    expect(inspectUnchecked(mechanical).problems).toEqual([
      { code: "meaning_unchecked", measure: "" },
    ]);
  });
});

describe("resolveGenerationFailure", () => {
  it("AIを呼べなかったときも、近い箇所は見せる", () => {
    const resolved = resolveGenerationFailure(context);
    expect(resolved.status).toBe("withheld");
    expect(resolved.related).toHaveLength(2);
  });

  it("近い箇所も無ければ、その旨の言葉にする", () => {
    expect(resolveGenerationFailure({ ...context, nearest: [] }).text).toBe(
      NOTHING_RELATED_LINE
    );
  });
});

describe("resolveAnswer（注記だけの箇所）", () => {
  it("近い箇所として見せるとき、注記だけの箇所は出さない", () => {
    const noteOnly = testPassage({ id: "d1-p60", text: "〔図の中の文字〕" });
    const resolved = resolveAnswer(
      answer({ kind: "not_found", answer: "", citations: [] }),
      { ...context, nearest: [noteOnly, wall] }
    );
    expect(resolved.related.map((source) => source.passageId)).toEqual([
      "d1-p30",
    ]);
  });
});

describe("excerptOf（注記）", () => {
  it("文字に起こすときの注記（〔 〕）は、見せる文に入れない", () => {
    expect(excerptOf("〔図の中の文字〕\n壁面後退15m\n歩行者通路6m", 140)).toBe(
      "壁面後退15m 歩行者通路6m"
    );
  });
});

describe("excerptOf（表）", () => {
  it("セルの区切り（|）は、見せる文に出さない", () => {
    expect(
      excerptOf(
        "令和3年 | 住友不動産株式会社が取得\n令和6年2月 | 区議会へ報告",
        140
      )
    ).toBe("令和3年　住友不動産株式会社が取得 令和6年2月　区議会へ報告");
  });
});

describe("excerptOf", () => {
  it("短い文はそのまま返す", () => {
    expect(excerptOf("短い文。\n次の行。", 100)).toBe("短い文。 次の行。");
  });

  it("長い文は、文の切れ目で切る", () => {
    const text = `${"あ".repeat(30)}。${"い".repeat(30)}。`;
    expect(excerptOf(text, 40)).toBe(`${"あ".repeat(30)}。`);
  });

  it("切れ目が無ければ、決まった長さで切って「…」を付ける", () => {
    expect(excerptOf("あ".repeat(50), 10)).toBe(`${"あ".repeat(10)}…`);
  });
});
