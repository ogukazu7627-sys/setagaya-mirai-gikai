// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  createStanceDialogueRoutes,
  type StanceDialogueDeps,
} from "../server/create-routes";
import { createMemoryRepository } from "../server/memory-repository";
import { HANDOFF_LINE } from "../shared/dialogue-lines";
import type { CounterpartTurn } from "../shared/schemas";
import { StanceDialoguePage } from "./stance-dialogue-page";

vi.mock("@/components/ai-elements/conversation", () => ({
  Conversation: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  ConversationContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));

const API = "/api/dialogue/test";

const reply: CounterpartTurn = {
  disposition: "reply",
  acknowledgement: "空のことが気になるのですね。",
  point: "区の説明では、140mは上限を新しくかけるためのものだそうです。",
  sourceIds: ["for-cap"],
  question: "この説明を聞いて、どう感じますか？",
  quickReplies: ["少し分かる"],
};

/** 画面からの fetch を、メモリだけで動く本物のルートにつなぐ。 */
function connect(overrides: Partial<StanceDialogueDeps> = {}) {
  const store = createMemoryRepository();
  const routes = createStanceDialogueRoutes(topic, {
    getUser: async () => ({ id: "test-user" }),
    checkBudgets: async () => undefined,
    isBudgetError: () => false,
    registerTelemetry: async () => undefined,
    generateTurn: async () => reply,
    generateCard: async () => ({
      startingPoint: "私は、空が心配で反対です。",
      understood: "",
      proposal: "高さのちがう案を見比べてから決めるなら、歩み寄れます。",
      openQuestion: "時間が足りるのかが気になります。",
    }),
    repository: store.repository,
    newId: store.uuid,
    ...overrides,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const action = url.replace(`${API}/`, "") as keyof typeof routes;
      return routes[action](new Request(`http://localhost${url}`, init));
    })
  );
  return store;
}

const actor = { exists: async () => false, ensure: vi.fn(async () => null) };

function renderPage(existing = false) {
  return render(
    <StanceDialoguePage
      topic={topic}
      apiBasePath={API}
      actor={{ ...actor, exists: async () => existing }}
    />
  );
}

async function startAsAgainst(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: /立場を選ぶ/ }));
  await user.click(screen.getByRole("button", { name: "反対" }));
  await user.click(
    screen.getByRole("button", { name: "空や街並みが変わってしまう" })
  );
  await user.click(
    screen.getByRole("button", { name: /この立場で話しはじめる/ })
  );
  await screen.findByTestId("stance-dialogue-chat");
}

async function say(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole("textbox"), text);
  await user.click(screen.getByRole("button", { name: "送信" }));
}

describe("StanceDialoguePage", () => {
  beforeEach(() => {
    actor.ensure.mockClear();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("同意するまでは先へ進めず、ページを開いただけでは利用者を作らない", async () => {
    connect();
    renderPage();
    expect(
      await screen.findByRole("heading", {
        name: /向こう側と、\s*話してみる。/,
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /立場を選ぶ/ })).toBeDisabled();
    expect(
      screen.getByText(/これは世論調査や投票ではなく/)
    ).toBeInTheDocument();
    expect(actor.ensure).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("反対を選ぶと、賛成側の声を預かるAIが相手になり、選んだ理由を受けて話しはじめる", async () => {
    const store = connect();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /立場を選ぶ/ }));
    await user.click(screen.getByRole("button", { name: "反対" }));
    expect(
      screen.getByText(/このあとの相手は、\s*賛成側の声を預かるAIです。/)
    ).toBeInTheDocument();
    // 賛成の理由は、反対を選んだ人には出さない。
    expect(
      screen.queryByRole("button", { name: "歩道や広場が広くなる" })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "空や街並みが変わってしまう" })
    );
    await user.click(
      screen.getByRole("button", { name: /この立場で話しはじめる/ })
    );

    expect(
      await screen.findByText(/賛成する人たちの声を預かっているAIです/)
    ).toBeInTheDocument();
    expect(actor.ensure).toHaveBeenCalledTimes(1);
    expect(store.sessions[0]).toMatchObject({
      stance: "against",
      reasonIds: ["against-reason-sky"],
    });
  });

  it("理由は2つまでしか選べない", async () => {
    connect();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /立場を選ぶ/ }));
    await user.click(screen.getByRole("button", { name: "賛成" }));
    for (const name of [
      "歩道や広場が広くなる",
      "街がにぎわい、衰えにくくなる",
      "長く話し合ってきた計画だから",
    ])
      await user.click(screen.getByRole("button", { name }));
    expect(
      screen.getByRole("button", { name: "長く話し合ってきた計画だから" })
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("返事には根拠の札が付き、開くと原文と出どころが読める", async () => {
    connect();
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await say(user, "空が狭くなるのが心配です");

    expect(
      await screen.findByText(/140mは上限を新しくかけるためのもの/)
    ).toBeInTheDocument();
    expect(screen.getByText("区の説明")).toBeInTheDocument();
    expect(
      screen.getByText(/現在、商業地域において高さ制限はない/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /区の資料を開く/ })
    ).toHaveAttribute(
      "href",
      "https://www.city.setagaya.lg.jp/documents/26896/04_shitugi.pdf"
    );
    // 答えの例を押すと、そのまま発言になる。
    await user.click(screen.getByRole("button", { name: "少し分かる" }));
    await waitFor(() =>
      expect(screen.getAllByText("少し分かる").length).toBeGreaterThan(0)
    );
  });

  it("相手の気持ちを言葉にし、役を降りる言葉を読んでから、歩み寄りへ進む", async () => {
    connect();
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await say(user, "空が狭くなるのが心配です");
    await screen.findByText(/140mは上限を新しくかけるためのもの/);
    await say(user, "上限がないよりはましだと思います");
    await user.click(
      await screen.findByRole("button", {
        name: /相手の気持ちを言葉にする段階へ進む/,
      })
    );
    expect(
      await screen.findByText(/賛成する人たちがいちばん守りたいもの/)
    ).toBeInTheDocument();
    await say(user, "駅前で暮らしを続けることだと思います");

    expect(
      await screen.findByText(new RegExp(HANDOFF_LINE))
    ).toBeInTheDocument();
    // 入力欄は消え、次へ進むボタンだけが残る。
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /歩み寄れる点を探す/ })
    );

    expect(
      await screen.findByRole("heading", {
        name: "歩み寄れる点は、ありそうですか。",
      })
    ).toBeInTheDocument();
    expect(screen.getByText("あなたの出発点")).toBeInTheDocument();
  });

  it("歩み寄りの種を選んでカードにまとめ、書き直して保存できる", async () => {
    const store = connect();
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await say(user, "空が狭くなるのが心配です");
    await screen.findByText(/140mは上限を新しくかけるためのもの/);
    await say(user, "上限がないよりはましだと思います");
    await user.click(
      await screen.findByRole("button", {
        name: /相手の気持ちを言葉にする段階へ進む/,
      })
    );
    await screen.findByText(/賛成する人たちがいちばん守りたいもの/);
    await say(user, "駅前で暮らしを続けることだと思います");
    await user.click(
      await screen.findByRole("button", { name: /歩み寄れる点を探す/ })
    );

    const build = await screen.findByRole("button", {
      name: /1枚のカードにまとめる/,
    });
    expect(build).toBeDisabled();
    await user.click(
      screen.getByRole("button", {
        name: "高さのちがう案を並べて、見比べてから決める",
      })
    );
    await user.click(build);

    const understood = await screen.findByLabelText(
      "向こう側の話で、もっともだと思ったこと"
    );
    expect(screen.getByLabelText("私の折衷案")).toHaveValue(
      "高さのちがう案を見比べてから決めるなら、歩み寄れます。"
    );
    await user.type(understood, "暮らしを続けたい気持ちは分かります。");
    await user.click(
      screen.getByRole("button", { name: "どちらかといえば反対" })
    );
    await user.click(
      screen.getByRole("button", { name: /この内容で保存して終える/ })
    );

    expect(await screen.findByText("保存しました")).toBeInTheDocument();
    const outcome = store.outcomes.get(store.sessions[0].id);
    expect(outcome?.finalCard?.understood).toBe(
      "暮らしを続けたい気持ちは分かります。"
    );
    expect(store.sessions[0].completedAt).not.toBeNull();
    expect(
      screen.getByRole("link", { name: /世田谷区都市計画審議会/ })
    ).toHaveAttribute(
      "href",
      "https://www.city.setagaya.lg.jp/02008/3676.html"
    );
  });

  it("「いまは歩み寄れない」を選んでも、カードにまとめられる", async () => {
    const store = connect({
      generateCard: async () => {
        throw new Error("model failed");
      },
    });
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await say(user, "空が狭くなるのが心配です");
    await screen.findByText(/140mは上限を新しくかけるためのもの/);
    await say(user, "上限がないよりはましだと思います");
    await user.click(
      await screen.findByRole("button", {
        name: /相手の気持ちを言葉にする段階へ進む/,
      })
    );
    await screen.findByText(/賛成する人たちがいちばん守りたいもの/);
    await say(user, "正直、分かりません");
    await user.click(
      await screen.findByRole("button", { name: /歩み寄れる点を探す/ })
    );
    await user.click(
      await screen.findByRole("button", { name: /いまは歩み寄れない、を選ぶ/ })
    );
    await user.click(
      screen.getByRole("button", { name: /1枚のカードにまとめる/ })
    );

    expect(await screen.findByLabelText("いまは歩み寄れない理由")).toHaveValue(
      "いまの時点では、歩み寄れる点を見つけられませんでした。"
    );
    expect(store.outcomes.get(store.sessions[0].id)?.bridgeChoice).toBe(
      "no_bridge"
    );
  });

  it("保存に失敗したときは、理由を画面に出し、書いた文を入力欄に戻す", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = connect();
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    store.repository.insertMessages = async () => {
      throw new Error("db down");
    };
    await say(user, "空が狭くなるのが心配です");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "返事を作れませんでした"
    );
    expect(screen.getByRole("textbox")).toHaveValue("空が狭くなるのが心配です");
    expect(store.messages.get(store.sessions[0].id)).toHaveLength(1);
    logged.mockRestore();
  });

  it("通信に失敗したときは、英語のエラー文をそのまま出さない", async () => {
    connect();
    const connected = vi.mocked(fetch).getMockImplementation();
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        if (url.endsWith("/turn")) throw new TypeError("Failed to fetch");
        return connected?.(url, init);
      })
    );
    await say(user, "空が狭くなるのが心配です");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("うまくいきませんでした");
    expect(alert).not.toHaveTextContent("Failed to fetch");
  });

  it("途中でやり直すと、いまの対話をやめて立場を選ぶ画面に戻る", async () => {
    const store = connect();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await user.click(screen.getByRole("button", { name: /やり直す/ }));

    expect(
      await screen.findByText("あなたの考えに近いのは、どれですか。")
    ).toBeInTheDocument();
    expect(store.sessions[0].abandoned).toBe(true);
  });

  it("返事が届かなくても保存が済んでいれば、読み直して続きを見せる", async () => {
    const store = connect();
    const connected = vi.mocked(fetch).getMockImplementation();
    let lost = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        const response = await connected?.(url, init);
        // 1回目の会話だけ、サーバーの処理は終わったのに返事が届かなかったことにする。
        if (url.endsWith("/turn") && !lost) {
          lost = true;
          throw new TypeError("Failed to fetch");
        }
        return response;
      })
    );
    const user = userEvent.setup();
    renderPage();
    await startAsAgainst(user);
    await say(user, "空が狭くなるのが心配です");

    expect(
      await screen.findByText(/140mは上限を新しくかけるためのもの/)
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(store.messages.get(store.sessions[0].id)).toHaveLength(3);
  });

  it("続きを読みこめなかったときは、黙って最初からにせず、再読み込みを促す", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );
    renderPage(true);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "続きを読みこめませんでした。ページを再読み込みしてください。"
    );
  });

  it("進行中の対話があれば、開いたときに続きから始まる", async () => {
    const store = connect();
    const session = await store.repository.createSession({
      topicSlug: topic.slug,
      userId: "test-user",
      stance: "for",
      reasonIds: [],
      consentVersion: "v",
    });
    await store.repository.insertMessages(session.id, [
      {
        turnIndex: 0,
        role: "counterpart",
        phase: "listen",
        content: "前回のつづきです",
        sourceIds: [],
        quickReplies: [],
        requestId: store.uuid(),
      },
    ]);
    renderPage(true);

    expect(await screen.findByText("前回のつづきです")).toBeInTheDocument();
    expect(screen.getByText("反対側の声を預かるAI")).toBeInTheDocument();
  });
});
