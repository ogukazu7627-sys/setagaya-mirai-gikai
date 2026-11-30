import { describe, expect, it, vi } from "vitest";
import type { AskResponse } from "../shared/api-types";
import { GENERATION_FAILED_LINE, NOT_FOUND_LINE } from "../shared/fixed-lines";
import { createKnowledge } from "../shared/knowledge";
import {
  MEANING_UNAVAILABLE,
  toMeaningCheckOutput,
} from "../shared/meaning-check";
import type { MeaningCheckOutput, ModelAnswer } from "../shared/schemas";
import { testDocument, testPassage } from "../shared/test-helpers";
import type { DocumentChatTopic } from "../shared/types";
import {
  createDocumentChatRoutes,
  type DocumentChatDeps,
  type GenerateParams,
  type MeaningCheckParams,
} from "./create-routes";

const USER = "11111111-1111-4111-8111-111111111111";
const SESSION = "22222222-2222-4222-8222-222222222222";

class BudgetError extends Error {}

const topic: DocumentChatTopic = {
  slug: "test",
  title: "テストの事案",
  subject: "テストの事案",
  lead: "",
  asOf: "2026-11-29",
  officialPage: { label: "", url: "https://example.com/", updated: "" },
  status: [],
  suggestions: [],
  contacts: [],
  documents: [testDocument({ id: "d1" })],
};

const knowledge = createKnowledge(
  topic,
  [
    testPassage({ id: "d1-p1", text: "この地区の街づくりの概要です。" }),
    testPassage({
      id: "d1-p2",
      page: 2,
      text: "建築物等の高さの最高限度は、要件に適合する場合は25mとする案です。",
    }),
    testPassage({
      id: "d1-p3",
      page: 3,
      text: "駐車台数は400台程度を想定しています。",
    }),
  ],
  { pinnedPassageIds: ["d1-p1"], synonyms: [] }
);

const grounded: ModelAnswer = {
  kind: "answer",
  answer: "配布資料では、要件に適合する場合は25mとする案が示されています。",
  citations: [
    { passageId: "d1-p2", quote: "要件に適合する場合は25mとする案です" },
  ],
  searchQueries: [],
};

/** どの文も「引用した箇所に書かれている」とする、検査役の返事。 */
const allSupported = ({ sentences }: MeaningCheckParams) =>
  toMeaningCheckOutput(sentences.map(() => "supported"));

function setup(overrides: Partial<DocumentChatDeps> = {}) {
  const calls: GenerateParams[] = [];
  const meaningCalls: MeaningCheckParams[] = [];
  const routes = createDocumentChatRoutes(knowledge, {
    getUser: async () => ({ id: USER }),
    allowRequest: async () => true,
    checkBudgets: async () => undefined,
    isBudgetError: (error) => error instanceof BudgetError,
    generateAnswer: async (params) => {
      calls.push(params);
      return grounded;
    },
    // 検査役のAIのかわり。どの文も「引用した箇所に書かれている」と返す。
    checkMeaning: async (params) => {
      meaningCalls.push(params);
      return allSupported(params);
    },
    ...overrides,
  });
  const ask = async (body: unknown) => {
    const response = await routes.ask(
      new Request("https://example.com/api/ask/test", {
        method: "POST",
        body: typeof body === "string" ? body : JSON.stringify(body),
      })
    );
    return { status: response.status, data: await response.json() };
  };
  return { ask, calls, meaningCalls };
}

const question = { sessionId: SESSION, question: "高さの最高限度は？" };

describe("createDocumentChatRoutes", () => {
  it("資料の引用で裏づけられた答えを返す", async () => {
    const { ask, calls } = setup();
    const { status, data } = await ask(question);
    expect(status).toBe(200);
    const { answer } = data as AskResponse;
    expect(answer.status).toBe("answered");
    expect(answer.sources).toEqual([
      {
        passageId: "d1-p2",
        docId: "d1",
        page: 2,
        quote:
          "建築物等の高さの最高限度は、要件に適合する場合は25mとする案です。",
        context: "",
        fromImage: false,
      },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ userId: USER, sessionId: SESSION });
    // 必ず渡す箇所と、質問に近い箇所が、AIへの指示に入っている。
    expect(calls[0].prompt).toContain("この地区の街づくりの概要です。");
    expect(calls[0].prompt).toContain("高さの最高限度");
  });

  it("利用者の印が無ければ、AIを呼ばずに断る", async () => {
    const { ask, calls } = setup({ getUser: async () => null });
    expect((await ask(question)).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("形の合わない質問は、AIを呼ばずに断る", async () => {
    const { ask, calls } = setup();
    expect((await ask("not json")).status).toBe(400);
    expect((await ask({ sessionId: SESSION, question: "" })).status).toBe(400);
    expect((await ask({ sessionId: "x", question: "高さは？" })).status).toBe(
      400
    );
    expect(calls).toHaveLength(0);
  });

  it("短い時間に送りすぎたら、AIを呼ばずに断る", async () => {
    const { ask, calls } = setup({ allowRequest: async () => false });
    const { status, data } = await ask(question);
    expect(status).toBe(429);
    expect(data.error).toContain("少し待ってから");
    expect(calls).toHaveLength(0);
  });

  it("利用上限に達していたら、AIを呼ばずに断る", async () => {
    const { ask, calls } = setup({
      checkBudgets: async () => {
        throw new BudgetError();
      },
    });
    const { status, data } = await ask(question);
    expect(status).toBe(429);
    expect(data.error).toContain("利用上限");
    expect(calls).toHaveLength(0);
  });

  it("AIを呼ぶ途中で利用上限に達したときも、上限の知らせを返す", async () => {
    const { ask } = setup({
      generateAnswer: async () => {
        throw new BudgetError();
      },
    });
    expect((await ask(question)).status).toBe(429);
  });

  it("AIが探し直しをたのんだら、その言葉で探した箇所を足して、もう一度だけ聞く", async () => {
    const answers: ModelAnswer[] = [
      {
        kind: "search",
        answer: "",
        citations: [],
        searchQueries: ["駐車台数"],
      },
      {
        kind: "answer",
        answer: "駐車台数は、400台程度を想定していると書かれています。",
        citations: [{ passageId: "d1-p3", quote: "駐車台数は400台程度を想定" }],
        searchQueries: [],
      },
    ];
    const calls: GenerateParams[] = [];
    const { ask } = setup({
      generateAnswer: async (params) => {
        calls.push(params);
        return answers[calls.length - 1];
      },
    });
    // 1回めの質問の言葉は、駐車台数の箇所にひとつも当たらない。
    const { data } = await ask({ sessionId: SESSION, question: "車は何台？" });
    expect(calls).toHaveLength(2);
    expect(calls[0].system).toContain("探し直し（1回だけできる）");
    expect(calls[0].provided.map((passage) => passage.id)).not.toContain(
      "d1-p3"
    );
    expect(calls[1].system).toContain("探し直しはもうできない");
    expect(calls[1].provided.map((passage) => passage.id)).toContain("d1-p3");
    expect((data as AskResponse).answer.status).toBe("answered");
  });

  it("探し直したあとでAIを呼べなくなったら、探し直した箇所を見せる", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    let count = 0;
    const { ask } = setup({
      generateAnswer: async () => {
        count += 1;
        if (count === 2) throw new Error("model down");
        return {
          kind: "search",
          answer: "",
          citations: [],
          searchQueries: ["駐車台数"],
        };
      },
    });
    const { status, data } = await ask({
      sessionId: SESSION,
      question: "車は何台？",
    });
    expect(status).toBe(200);
    const { answer } = data as AskResponse;
    expect(answer.text).toBe(GENERATION_FAILED_LINE);
    expect(answer.related[0].passageId).toBe("d1-p3");
    error.mockRestore();
  });

  it("回数の確認そのものが失敗したら、AIを呼ばず、質問の中身をログに出さない", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { ask, calls } = setup({
      allowRequest: async () => {
        throw new Error("rate limit store down: 高さの最高限度は？");
      },
    });
    expect((await ask(question)).status).toBe(500);
    expect(calls).toHaveLength(0);
    expect(JSON.stringify(error.mock.calls)).not.toContain("高さ");
    error.mockRestore();
  });

  it("2回めも探し直しをたのまれたら、見つからなかったことにして止める", async () => {
    const generateAnswer = vi.fn(
      async (): Promise<ModelAnswer> => ({
        kind: "search",
        answer: "",
        citations: [],
        searchQueries: ["駐車台数"],
      })
    );
    const { ask } = setup({ generateAnswer });
    const { data } = await ask(question);
    expect(generateAnswer).toHaveBeenCalledTimes(2);
    expect((data as AskResponse).answer).toMatchObject({
      status: "not_found",
      text: NOT_FOUND_LINE,
    });
  });

  it("AIが資料に無いことを書いたら、答えを出さず、AIが根拠に選んだ資料の文を見せる", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { ask } = setup({
      generateAnswer: async () => ({
        ...grounded,
        answer: "高さは60mまで認められます。",
      }),
    });
    const { data } = await ask(question);
    const { answer } = data as AskResponse;
    expect(answer.status).toBe("withheld");
    expect(answer.text).not.toContain("60m");
    expect(answer.sources).toEqual([]);
    expect(answer.related[0]).toMatchObject({
      passageId: "d1-p2",
      quote:
        "建築物等の高さの最高限度は、要件に適合する場合は25mとする案です。",
    });
    warn.mockRestore();
  });

  it("検査で止めたときは、どの検査で外れたかだけを返してログに残す（答えの中身は出さない）", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { ask } = setup({
      generateAnswer: async () => ({
        ...grounded,
        answer: "高さは60mまで認められます。",
      }),
    });
    const { data } = await ask(question);
    const { diagnostics } = data as AskResponse;
    expect(diagnostics).toEqual(
      expect.arrayContaining([expect.stringMatching(/^number \d+件$/)])
    );
    expect(JSON.stringify(data)).not.toContain("60m");
    expect(warn).toHaveBeenCalledWith(
      "Document chat answer withheld",
      expect.stringContaining("number")
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("60m");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(question.question);
    warn.mockRestore();
  });

  describe("検査に通らなかった答えの書き直し", () => {
    const ungrounded: ModelAnswer = {
      ...grounded,
      answer: "高さは60mまで認められます。",
    };

    /** 1回めは検査に通らない答え、2回めは next を返すAI。 */
    function setupRewrite(next: () => Promise<ModelAnswer>) {
      let round = 0;
      const calls: GenerateParams[] = [];
      const setupResult = setup({
        generateAnswer: async (params) => {
          calls.push(params);
          round += 1;
          return round === 1 ? ungrounded : next();
        },
      });
      return { ask: setupResult.ask, calls };
    }

    it("理由を伝えて1回だけ書き直させ、検査に通った答えを出す", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, calls } = setupRewrite(async () => grounded);
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(answer.status).toBe("answered");
      expect(answer.text).toBe(grounded.answer);
      expect(calls).toHaveLength(2);
      // 2回めには、前の答えと、通らなかった理由を渡している。探し直しはさせない。
      expect(calls[1].system).toContain("書き直し（1回だけ）");
      expect(calls[1].system).not.toContain("探し直し（1回だけできる）");
      expect(calls[1].prompt).toContain(
        "<previous_answer>高さは60mまで認められます。</previous_answer>"
      );
      expect(calls[1].prompt).toContain("引用した箇所に書かれていない");
      expect(diagnostics?.at(-1)).toBe("rewrite ok");
      expect(JSON.stringify(data)).not.toContain("60m");
      warn.mockRestore();
    });

    it("書き直しも検査に通らなければ、最初の結果を見せる（聞くのは2回まで）", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, calls } = setupRewrite(async () => ({
        ...grounded,
        answer: "高さは80mまで認められます。",
      }));
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(calls).toHaveLength(2);
      expect(answer.status).toBe("withheld");
      expect(answer.related[0].passageId).toBe("d1-p2");
      expect(diagnostics).toContain("rewrite");
      expect(JSON.stringify(data)).not.toMatch(/60m|80m/);
      warn.mockRestore();
    });

    it("書き直しで、答えられない・探し直したいと返されたら、最初の結果を見せる", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      for (const kind of ["not_found", "search", "no_opinion"] as const) {
        const { ask, calls } = setupRewrite(async () => ({
          kind,
          answer: "",
          citations: [],
          searchQueries: kind === "search" ? ["高さ"] : [],
        }));
        const { data } = await ask(question);
        const { answer } = data as AskResponse;
        expect(calls).toHaveLength(2);
        expect(answer.status).toBe("withheld");
        expect(answer.related[0].passageId).toBe("d1-p2");
      }
      warn.mockRestore();
    });

    it("書き直しを作れなかったら、最初の結果を見せ、失敗の種類だけをログに残す", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { ask } = setupRewrite(async () => {
        throw new TypeError(`失敗 ${question.question}`);
      });
      const { status, data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(status).toBe(200);
      expect(answer.status).toBe("withheld");
      expect(answer.related[0].passageId).toBe("d1-p2");
      expect(diagnostics?.at(-1)).toBe("rewrite failed");
      expect(error).toHaveBeenCalledWith(
        "Document chat rewrite failed",
        "TypeError"
      );
      expect(JSON.stringify(error.mock.calls)).not.toContain(question.question);
      warn.mockRestore();
      error.mockRestore();
    });

    it("書き直しの途中で利用上限に達しても、最初の結果は見せる", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { ask } = setupRewrite(async () => {
        throw new BudgetError();
      });
      const { status, data } = await ask(question);
      expect(status).toBe(200);
      expect((data as AskResponse).answer.status).toBe("withheld");
      expect(error).not.toHaveBeenCalled();
      warn.mockRestore();
      error.mockRestore();
    });

    it("探し直したあとの答えが検査に通らなかったときも、探し直した箇所のまま書き直させる", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let round = 0;
      const calls: GenerateParams[] = [];
      const { ask } = setup({
        generateAnswer: async (params) => {
          calls.push(params);
          round += 1;
          if (round === 1)
            return {
              kind: "search",
              answer: "",
              citations: [],
              searchQueries: ["駐車台数"],
            };
          return round === 2 ? ungrounded : grounded;
        },
      });
      const { data } = await ask(question);
      expect(calls).toHaveLength(3);
      expect(calls[2].provided).toEqual(calls[1].provided);
      expect((data as AskResponse).answer.status).toBe("answered");
      warn.mockRestore();
    });
  });

  describe("意味の検査（答えを、引用した箇所の文と読み比べる2回めのAI呼び出し）", () => {
    /** やさしく言いかえた答え。言葉の重なりは、5割に届かない。 */
    const plain: ModelAnswer = {
      ...grounded,
      answer: "条件を満たすときは、25mまでとする案です。",
    };
    /** 引用した箇所の言葉のまま、案を決まったことのように書いた答え。言葉の重なりでは止まらない。 */
    const decided: ModelAnswer = {
      ...grounded,
      answer: "建築物等の高さの最高限度は、25mとすることが決まりました。",
    };

    /**
     * AIは answers を順に返す（足りなくなったら最後のものをくり返す）。
     * 検査役は judge の返事を返す。呼ばれた回数は answerCalls・meaningCalls で数える。
     */
    function setupJudge(
      answers: ModelAnswer[],
      judge: (
        params: MeaningCheckParams,
        round: number
      ) => Promise<MeaningCheckOutput>
    ) {
      const answerCalls: GenerateParams[] = [];
      const meaningCalls: MeaningCheckParams[] = [];
      const { ask } = setup({
        generateAnswer: async (params) => {
          answerCalls.push(params);
          return answers[Math.min(answerCalls.length, answers.length) - 1];
        },
        checkMeaning: async (params) => {
          meaningCalls.push(params);
          return judge(params, meaningCalls.length);
        },
      });
      return { ask, answerCalls, meaningCalls };
    }

    /** fabricated と同じ文だけを「書かれていない」とする検査役。 */
    const unsupportedOnly =
      (fabricated: string) =>
      async ({ sentences }: MeaningCheckParams) =>
        toMeaningCheckOutput(
          sentences.map((sentence) =>
            sentence === fabricated ? "unsupported" : "supported"
          )
        );
    const supportsAll = async (params: MeaningCheckParams) =>
      allSupported(params);

    it("機械の検査を通った答えの文と、引用した箇所だけを検査役へ渡す（質問や、これまでのやりとりは渡さない）", async () => {
      const { ask, meaningCalls } = setup();
      await ask({
        ...question,
        history: [{ role: "user", text: "公園はできますか" }],
      });
      expect(meaningCalls).toEqual([
        {
          sentences: [grounded.answer],
          cited: [
            testPassage({
              id: "d1-p2",
              page: 2,
              text: "建築物等の高さの最高限度は、要件に適合する場合は25mとする案です。",
            }),
          ],
          userId: USER,
          sessionId: SESSION,
        },
      ]);
    });

    it("やさしく言いかえた答えも、検査役が「書かれている」とすれば出す", async () => {
      const { ask } = setupJudge([plain], supportsAll);
      const { data } = await ask(question);
      expect((data as AskResponse).answer).toMatchObject({
        status: "answered",
        text: plain.answer,
      });
      expect(data).not.toHaveProperty("diagnostics");
    });

    it("意味を変えた答えは、検査役が「書かれていない」としたら、理由を伝えて1回だけ書き直させる", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, answerCalls, meaningCalls } = setupJudge(
        [decided, grounded],
        unsupportedOnly(decided.answer)
      );
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(answerCalls).toHaveLength(2);
      expect(meaningCalls).toHaveLength(2);
      expect(answerCalls[1].prompt).toContain(
        "引用した箇所に書かれていないか、引用した箇所と意味が変わっている"
      );
      expect(answerCalls[1].prompt).toContain(`「${decided.answer}」`);
      expect(answer).toMatchObject({
        status: "answered",
        text: grounded.answer,
      });
      expect(diagnostics).toEqual(["meaning 1/1", "rewrite ok"]);
      warn.mockRestore();
    });

    it("書き直した答えも意味の検査に通らなければ、答えを出さず、外れた文の数だけを返す", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, answerCalls, meaningCalls } = setupJudge(
        [decided],
        unsupportedOnly(decided.answer)
      );
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(answerCalls).toHaveLength(2);
      expect(meaningCalls).toHaveLength(2);
      expect(answer.status).toBe("withheld");
      expect(answer.related[0].passageId).toBe("d1-p2");
      expect(diagnostics).toEqual(["meaning 1/1", "rewrite", "meaning 1/1"]);
      // 答えの中身は、返事にもログにも出さない。
      expect(JSON.stringify(data)).not.toContain("決まりました");
      expect(JSON.stringify(warn.mock.calls)).not.toContain("決まりました");
      expect(warn).toHaveBeenCalledWith(
        "Document chat answer withheld",
        "meaning 1/1"
      );
      warn.mockRestore();
    });

    it("検査役が止めた答えの書き直しは、もう一度検査役に確かめられなければ出さない（言葉の重なりだけでは通さない）", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      // 書き直しても同じ文。資料の言葉のままなので、言葉の重なりは通ってしまう。
      const { ask, meaningCalls } = setupJudge(
        [decided],
        async (params, round) => {
          if (round === 2) throw new Error("model down");
          return unsupportedOnly(decided.answer)(params);
        }
      );
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(meaningCalls).toHaveLength(2);
      expect(answer.status).toBe("withheld");
      expect(diagnostics).toEqual([
        "meaning 1/1",
        "rewrite",
        MEANING_UNAVAILABLE,
      ]);
      expect(JSON.stringify(data)).not.toContain("決まりました");
      warn.mockRestore();
      error.mockRestore();
    });

    it("検査役の返事を答えの文と結べなければ、言葉の重なりには戻さず、書き直させる。それでも結べなければ出さない", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, answerCalls } = setupJudge([grounded], async () =>
        toMeaningCheckOutput(["supported", "supported", "supported"])
      );
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(answerCalls).toHaveLength(2);
      expect(answerCalls[1].prompt).toContain(
        "検査役が、答えの文を1文ずつ確かめられなかった"
      );
      expect(answer.status).toBe("withheld");
      expect(diagnostics).toEqual([
        "meaning_unchecked",
        "rewrite",
        "meaning_unchecked",
      ]);
      warn.mockRestore();
    });

    it("機械の検査で外れた答えは、検査役に渡さない", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { ask, meaningCalls } = setupJudge(
        [{ ...grounded, answer: "高さは60mまで認められます。" }],
        supportsAll
      );
      await ask(question);
      expect(meaningCalls).toHaveLength(0);
      warn.mockRestore();
    });

    it.each([
      "no_opinion",
      "not_found",
      "out_of_scope",
    ] as const)("答えでない返事（%s）は、検査役に渡さない", async (kind) => {
      const { ask, meaningCalls } = setupJudge(
        [{ kind, answer: "", citations: [], searchQueries: [] }],
        supportsAll
      );
      const { data } = await ask(question);
      expect((data as AskResponse).answer.status).toBe(kind);
      expect(meaningCalls).toHaveLength(0);
    });

    it("検査役を呼べなかったら、言葉の重なりで判定し、失敗の種類だけをログに残す", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { ask } = setupJudge([grounded], async () => {
        throw new TypeError(`失敗 ${grounded.answer}`);
      });
      const { status, data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(status).toBe(200);
      // 資料の言葉で書いた答えは、言葉の重なりの検査を通る。
      expect(answer.status).toBe("answered");
      expect(diagnostics).toEqual([MEANING_UNAVAILABLE]);
      expect(error).toHaveBeenCalledWith(
        "Document chat meaning check failed",
        "TypeError"
      );
      expect(JSON.stringify(error.mock.calls)).not.toContain("25m");
      error.mockRestore();
    });

    it("検査役を一度呼べなかったら、書き直した答えの検査ではもう呼ばず、言葉の重なりで判定する", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { ask, answerCalls, meaningCalls } = setupJudge(
        [plain, grounded],
        async () => {
          throw new Error("model down");
        }
      );
      const { data } = await ask(question);
      const { answer, diagnostics } = data as AskResponse;
      expect(answerCalls).toHaveLength(2);
      // 検査役の待ち時間を、1つの質問で2回くり返さない。
      expect(meaningCalls).toHaveLength(1);
      expect(answerCalls[1].prompt).toContain(
        "引用した箇所の言葉から離れている"
      );
      expect(answer).toMatchObject({
        status: "answered",
        text: grounded.answer,
      });
      expect(diagnostics).toEqual([
        expect.stringMatching(/^sentence_overlap \d+\/\d+$/),
        expect.stringMatching(/^answer_overlap \d+\/\d+$/),
        MEANING_UNAVAILABLE,
        "rewrite ok",
        MEANING_UNAVAILABLE,
      ]);
      warn.mockRestore();
      error.mockRestore();
    });

    it("検査役の利用上限に達していても、答えは言葉の重なりで判定して返す（失敗ではなく、上限として残す）", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { ask } = setupJudge([grounded], async () => {
        throw new BudgetError();
      });
      const { status, data } = await ask(question);
      expect(status).toBe(200);
      expect((data as AskResponse).answer.status).toBe("answered");
      expect((data as AskResponse).diagnostics).toEqual([MEANING_UNAVAILABLE]);
      expect(error).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        "Document chat meaning check skipped",
        "limit"
      );
      warn.mockRestore();
      error.mockRestore();
    });

    it("探し直しと書き直しが重なっても、AIの呼び出しは、答え3回と検査役2回まで", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const search: ModelAnswer = {
        kind: "search",
        answer: "",
        citations: [],
        searchQueries: ["高さ"],
      };
      const { ask, answerCalls, meaningCalls } = setupJudge(
        [search, decided],
        unsupportedOnly(decided.answer)
      );
      const { data } = await ask(question);
      expect(answerCalls).toHaveLength(3);
      expect(meaningCalls).toHaveLength(2);
      expect((data as AskResponse).answer.status).toBe("withheld");
      warn.mockRestore();
    });
  });

  it("検査をすべて通って答えを出したときは、検査の覚え書きを付けない", async () => {
    const { ask } = setup();
    const { data } = await ask(question);
    expect(data).not.toHaveProperty("diagnostics");
  });

  it("AIを呼べなくても、近い箇所を資料の文のまま返す", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { ask } = setup({
      generateAnswer: async () => {
        throw new Error("model down: 高さの最高限度は？");
      },
    });
    const { status, data } = await ask(question);
    expect(status).toBe(200);
    const { answer } = data as AskResponse;
    expect(answer.text).toBe(GENERATION_FAILED_LINE);
    expect(answer.related[0].passageId).toBe("d1-p2");
    // 質問の中身はログに出さない。
    expect(JSON.stringify(error.mock.calls)).not.toContain("高さ");
    error.mockRestore();
  });

  it("これまでのやりとりを、AIへの指示に入れる", async () => {
    const { ask, calls } = setup();
    await ask({
      ...question,
      history: [{ role: "user", text: "公園はできますか" }],
    });
    expect(calls[0].prompt).toContain(
      '<message role="user">公園はできますか</message>'
    );
  });
});
