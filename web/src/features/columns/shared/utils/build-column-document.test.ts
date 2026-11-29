import type { Root } from "hast";
import rehypeStringify from "rehype-stringify";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import {
  buildColumnDocument,
  collectBlockBillIds,
  countColumnCharacters,
} from "./build-column-document";
import { parseColumnBlocks } from "./parse-column-blocks";

const PUBLISHED_ID = "1b5cfec5-cab2-4eb1-b826-4020eb0acff7";
const DRAFT_ID = "5877295e-96f6-44fa-a39e-ba1b150a05e5";
const SITE = "https://civictech-setagaya.org";

const BODY = `:::summary 先に、いまの状況
1. **計画は、まだ決まっていません。** 2026年11月29日の時点の話です。
:::

書き出しの段落です。[下書きの記事](${SITE}/bills/${DRAFT_ID})に書きました。

## 気がかりを確かめる

### まず、なぜ140mなのか

### 「ビル風が心配」

:::voice 意見書｜区が紹介
「1つ目の声」
:::

:::voice 情報交換会｜区が報告
「2つ目の声」
:::

本文をはさみます。

:::voice 意見書｜区が紹介
「3つ目の声」
:::

:::cards くわしく読む
- [下書きの記事](${SITE}/bills/${DRAFT_ID})｜委員会の報告｜案内
- [公開ずみの記事](${SITE}/bills/${PUBLISHED_ID}#councilor-opinion-2)｜陳情の審査｜案内
:::

:::cards 下書きだけのカード
- [下書きの記事](${SITE}/bills/${DRAFT_ID})
:::

:::end

## 続きを読む

:::index 知りたいこと別に

### 高さ

- [下書きの記事](${SITE}/bills/${DRAFT_ID})（2025年6月）

### 地権者の暮らし

- [公開ずみの記事](${SITE}/bills/${PUBLISHED_ID})（2026年7月）
- [下書きの記事](${SITE}/bills/${DRAFT_ID})（2025年6月）
:::
`;

const blocks = parseColumnBlocks(BODY);

function toHtml(tree: Root): string {
  return unified().use(rehypeStringify).stringify(tree);
}

describe("buildColumnDocument", () => {
  const document = buildColumnDocument(blocks, new Set([PUBLISHED_ID]));

  it("「いまの状況」の箱を、本文の並びから外して別に持つ", () => {
    expect(document.summary?.title).toBe("先に、いまの状況");
    expect(document.blocks.map((block) => block.type)).toEqual([
      "markdown",
      "voices",
      "markdown",
      "voices",
      "cards",
      "end",
      "markdown",
      "index",
    ]);
  });

  it("h2 と h3 に順番の id を振って、目次をつくる", () => {
    expect(document.toc).toEqual([
      { id: "sec-1", text: "気がかりを確かめる", level: 2 },
      { id: "sec-2", text: "まず、なぜ140mなのか", level: 3 },
      { id: "sec-3", text: "「ビル風が心配」", level: 3 },
      { id: "sec-4", text: "続きを読む", level: 2 },
    ]);
  });

  it("かぎかっこで始まる h3 だけに、ふきだしの印をつける", () => {
    const [first] = document.blocks;
    const html = first.type === "markdown" ? toHtml(first.tree) : "";

    expect(html).toContain('<h2 id="sec-1">気がかりを確かめる</h2>');
    expect(html).toContain('<h3 id="sec-2">まず、なぜ140mなのか</h3>');
    expect(html).toContain(
      '<h3 id="sec-3" data-quote-heading="true">「ビル風が心配」</h3>'
    );
  });

  it("本文の中の、公開されていない記事へのリンクは文字にする", () => {
    const [first] = document.blocks;
    const html = first.type === "markdown" ? toHtml(first.tree) : "";

    expect(html).toContain(
      "<p>書き出しの段落です。下書きの記事に書きました。</p>"
    );
  });

  it("続けて書いた声を1つにまとめ、間に本文があれば分ける", () => {
    const voices = document.blocks.filter((block) => block.type === "voices");

    expect(voices.map((block) => block.voices.map((v) => v.quote))).toEqual([
      ["「1つ目の声」", "「2つ目の声」"],
      ["「3つ目の声」"],
    ]);
  });

  it("カードは公開されている記事だけを、サイト内リンクにして出す", () => {
    const cards = document.blocks.filter((block) => block.type === "cards");

    expect(cards).toHaveLength(1);
    expect(cards[0].label).toBe("くわしく読む");
    expect(cards[0].cards).toEqual([
      {
        href: `/bills/${PUBLISHED_ID}#councilor-opinion-2`,
        title: "公開ずみの記事",
        meta: "陳情の審査",
        teaser: "案内",
      },
    ]);
  });

  it("一覧は、公開されている記事のない分野ごと出さない", () => {
    const index = document.blocks.find((block) => block.type === "index");

    expect(index?.groups).toEqual([
      {
        title: "地権者の暮らし",
        items: [
          {
            href: `/bills/${PUBLISHED_ID}`,
            title: "公開ずみの記事",
            meta: "2026年7月",
            teaser: "",
          },
        ],
      },
    ]);
  });

  it("どの記事も公開されていなければ、カードと一覧を出さない", () => {
    const types = buildColumnDocument(blocks, new Set<string>()).blocks.map(
      (block) => block.type
    );

    expect(types).not.toContain("cards");
    expect(types).not.toContain("index");
    expect(types).toContain("end");
  });
});

describe("buildColumnDocument（見出しの扱い）", () => {
  const OTHER_ID = "e7e04a22-74dc-412c-bd29-d0ac575a8459";

  it("目次に入れるのは h2 と h3 だけで、ふきだしの印は h3 だけにつける", () => {
    const document = buildColumnDocument(
      parseColumnBlocks(
        "## 「かぎかっこの大見出し」\n\n#### 細かい見出し\n\n本文です。"
      ),
      new Set<string>()
    );
    const [first] = document.blocks;

    expect(document.toc).toEqual([
      { id: "sec-1", text: "「かぎかっこの大見出し」", level: 2 },
    ]);
    expect(first.type === "markdown" ? toHtml(first.tree) : "").not.toContain(
      "data-quote-heading"
    );
  });

  it("下の箇条書きが未公開で消えた見出しは、本文にも目次にも出さない", () => {
    const document = buildColumnDocument(
      parseColumnBlocks(
        `本文です。\n\n## 関連する記事\n\n- [下書き](${SITE}/bills/${DRAFT_ID})\n\n## 次の節目\n\n続きです。`
      ),
      new Set<string>()
    );

    expect(document.toc).toEqual([{ id: "sec-1", text: "次の節目", level: 2 }]);
  });

  it("箇条書きが消えても、すぐ後ろに部品が続く見出しは残す", () => {
    const document = buildColumnDocument(
      parseColumnBlocks(
        `## 寄せられた声\n\n- [下書き](${SITE}/bills/${DRAFT_ID})\n\n:::voice 意見書｜区が紹介\n「声です」\n:::`
      ),
      new Set<string>()
    );

    expect(document.toc).toEqual([
      { id: "sec-1", text: "寄せられた声", level: 2 },
    ]);
    expect(document.blocks.map((block) => block.type)).toEqual([
      "markdown",
      "voices",
    ]);
  });

  it("後ろに続くのが、1枚も出ない記事カードだけなら、見出しも出さない", () => {
    const body = `## 関連する記事\n\n- [下書き](${SITE}/bills/${DRAFT_ID})\n\n:::cards くわしく読む\n- [別の下書き](${SITE}/bills/${OTHER_ID})\n:::`;

    expect(
      buildColumnDocument(parseColumnBlocks(body), new Set<string>()).toc
    ).toEqual([]);
    expect(
      buildColumnDocument(parseColumnBlocks(body), new Set([OTHER_ID])).toc
    ).toEqual([{ id: "sec-1", text: "関連する記事", level: 2 }]);
  });
});

describe("buildColumnDocument（サイトの外へのカードと、横長の絵）", () => {
  const EXTERNAL_URL = "https://moshimo.civictech-setagaya.org/";
  const body = `## 計画の中身

:::photo
![模型の街](site-dawn.jpg)

特設サイトの模型から。
:::

:::cards
- [特設サイト](${EXTERNAL_URL})｜特設サイト｜模型の街で見られます
- [下書きの記事](${SITE}/bills/${DRAFT_ID})｜委員会の報告｜案内
:::`;

  it("サイトの外へのカードは、公開の確認をせずにそのまま出す", () => {
    const document = buildColumnDocument(
      parseColumnBlocks(body),
      new Set<string>()
    );
    const cards = document.blocks.find((block) => block.type === "cards");

    expect(document.blocks.map((block) => block.type)).toEqual([
      "markdown",
      "photo",
      "cards",
    ]);
    expect(cards?.cards.map((card) => card.href)).toEqual([EXTERNAL_URL]);
  });

  it("箇条書きが消えても、すぐ後ろにサイトの外へのカードか絵が続く見出しは残す", () => {
    const heading = `## 関連するページ\n\n- [下書き](${SITE}/bills/${DRAFT_ID})\n\n`;

    for (const following of [
      `:::cards\n- [特設サイト](${EXTERNAL_URL})\n:::`,
      ":::photo\n![模型の街](site-dawn.jpg)\n:::",
    ]) {
      expect(
        buildColumnDocument(
          parseColumnBlocks(heading + following),
          new Set<string>()
        ).toc
      ).toEqual([{ id: "sec-1", text: "関連するページ", level: 2 }]);
    }
  });

  it("サイトの外へのカードは、公開の確認にかける記事に数えない", () => {
    expect(collectBlockBillIds(parseColumnBlocks(body))).toEqual([DRAFT_ID]);
  });

  it("絵の説明の文は、読む文字に数える", () => {
    expect(
      countColumnCharacters(
        parseColumnBlocks(":::photo\n![絵](site-dawn.jpg)\n\n説明です\n:::")
      )
    ).toBe("説明です".length);
  });
});

describe("collectBlockBillIds", () => {
  it("本文・カード・一覧から、出てきた順に重複なく集める", () => {
    expect(collectBlockBillIds(blocks)).toEqual([DRAFT_ID, PUBLISHED_ID]);
  });

  it("本文だけ・カードだけ・一覧だけに出てくる記事も、もれなく集める", () => {
    const bodyOnly = "11111111-1111-4111-8111-111111111111";
    const cardOnly = "22222222-2222-4222-8222-222222222222";
    const indexOnly = "33333333-3333-4333-8333-333333333333";

    expect(
      collectBlockBillIds(
        parseColumnBlocks(`本文の[リンク](${SITE}/bills/${bodyOnly})です。

:::cards くわしく読む
- [カード](${SITE}/bills/${cardOnly})
:::

:::index 一覧

### 分野

- [一覧の記事](${SITE}/bills/${indexOnly})
:::`)
      )
    ).toEqual([bodyOnly, cardOnly, indexOnly]);
  });
});

describe("countColumnCharacters", () => {
  it("本文と部品の文字を数え、空白は数えない", () => {
    expect(
      countColumnCharacters(
        parseColumnBlocks(
          "**太字**と [リンク](https://example.com) です。\n\n:::closing\nしめの一文\n:::"
        )
      )
    ).toBe("太字とリンクです。しめの一文".length);
  });

  it.each([
    [":::summary 要点\n1. **大事** 補足\n:::", "要点大事補足"],
    [":::scenes\n![絵](scene.jpg)\n\n説明です\n:::", "説明です"],
    [":::voice 札｜出どころ\n「声」\n:::", "「声」札出どころ"],
    [":::bars 題\n要点\n\n- 140m｜計画｜140\n\n注\n:::", "題要点注140m計画"],
    [
      ":::roles 題\n- 区｜決める\n\n道\n\n- 陳情｜出す\n:::",
      "題道区決める陳情出す",
    ],
    [":::ratio 題\n- 1,200｜通\n- 8/10｜説明\n\n注\n:::", "題1,200通説明注"],
    [":::targets 題\n要点\n\n- 5月\n- 2月\n:::", "題要点5月2月"],
    [":::steps 題\n- 7月｜素案｜予定\n:::", "題7月素案予定"],
  ])("部品の中の文も数える: %s", (body, counted) => {
    expect(countColumnCharacters(parseColumnBlocks(body))).toBe(counted.length);
  });

  it("ほかの記事への案内（カードと一覧）は数えない", () => {
    const withoutGuides = parseColumnBlocks("本文です。");
    const withGuides = parseColumnBlocks(`本文です。

:::cards くわしく読む
- [記事](${SITE}/bills/${PUBLISHED_ID})｜種類｜案内
:::

:::index 一覧

### 分野

- [記事](${SITE}/bills/${PUBLISHED_ID})（補足）
:::`);

    expect(countColumnCharacters(withGuides)).toBe(
      countColumnCharacters(withoutGuides)
    );
  });
});
