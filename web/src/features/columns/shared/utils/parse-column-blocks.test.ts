import { describe, expect, it } from "vitest";
import { parseColumnBlocks } from "./parse-column-blocks";

const BILL_URL =
  "https://civictech-setagaya.org/bills/5877295e-96f6-44fa-a39e-ba1b150a05e5";
const OTHER_BILL_URL =
  "https://civictech-setagaya.org/bills/1b5cfec5-cab2-4eb1-b826-4020eb0acff7";

describe("parseColumnBlocks", () => {
  it("ふつうの Markdown と部品を、書いた順に分ける", () => {
    const blocks = parseColumnBlocks(`最初の段落です。

:::closing
しめの一文です。
:::

## 次の見出し

続きの段落です。`);

    expect(blocks).toEqual([
      { type: "markdown", markdown: "最初の段落です。" },
      { type: "closing", text: "しめの一文です。" },
      { type: "markdown", markdown: "## 次の見出し\n\n続きの段落です。" },
    ]);
  });

  it("部品がなければ、全体を1つの Markdown として返す", () => {
    expect(parseColumnBlocks("本文です。\n\n- 箇条書き")).toEqual([
      { type: "markdown", markdown: "本文です。\n\n- 箇条書き" },
    ]);
  });

  it("summary: 番号つきの項目を、大事な文と補足に分ける", () => {
    const [block] = parseColumnBlocks(`:::summary 先に、いまの状況を3つだけ
1. **計画は、まだ決まっていません。** 2026年11月29日の時点の話です。
2. **区が決める予定は、2027年2月です。**
:::`);

    expect(block).toEqual({
      type: "summary",
      title: "先に、いまの状況を3つだけ",
      items: [
        {
          lead: "計画は、まだ決まっていません。",
          note: "2026年11月29日の時点の話です。",
        },
        { lead: "区が決める予定は、2027年2月です。", note: "" },
      ],
    });
  });

  it("scenes: 画像の行と、説明の文を読む", () => {
    const [block] = parseColumnBlocks(`:::scenes
![見上げた高いビル](scene-tower.jpg)
![2つのビル](scene-140m.jpg)

動画の場面です。
:::`);

    expect(block).toEqual({
      type: "scenes",
      images: [
        { src: "scene-tower.jpg", alt: "見上げた高いビル" },
        { src: "scene-140m.jpg", alt: "2つのビル" },
      ],
      caption: "動画の場面です。",
    });
  });

  it("photo: 横長の絵1枚と、説明の文を読む", () => {
    const [block] = parseColumnBlocks(`:::photo
![明け方の街に立つ高い建物の模型](site-dawn.jpg)

特設サイトの模型から。
:::`);

    expect(block).toEqual({
      type: "photo",
      image: { src: "site-dawn.jpg", alt: "明け方の街に立つ高い建物の模型" },
      caption: "特設サイトの模型から。",
    });
  });

  it("cards: サイトの外のページへのカードも書ける", () => {
    const [block] = parseColumnBlocks(`:::cards
- [まだ建っていない140メートルの一日](https://moshimo.civictech-setagaya.org/)｜特設サイト｜模型の街で見られます
:::`);

    expect(block).toEqual({
      type: "cards",
      label: "",
      cards: [
        {
          href: "https://moshimo.civictech-setagaya.org/",
          title: "まだ建っていない140メートルの一日",
          meta: "特設サイト",
          teaser: "模型の街で見られます",
        },
      ],
    });
  });

  it("voice: 引用の文と、出どころの札・説明を読む", () => {
    const [block] =
      parseColumnBlocks(`:::voice 意見書｜区が2026年9月の委員会で紹介
「朝のラッシュはさらに混むでしょう」
:::`);

    expect(block).toEqual({
      type: "voice",
      quote: "「朝のラッシュはさらに混むでしょう」",
      source: "意見書",
      note: "区が2026年9月の委員会で紹介",
    });
  });

  it("cards: 題名・リンク・種類・ひとこと案内を読む", () => {
    const [block] = parseColumnBlocks(`:::cards くわしく読む
- [なぜ高さ140m？](${BILL_URL})｜委員会の報告・2025年6月｜区の説明が読めます
- [地権者の願いは？](${OTHER_BILL_URL})
:::`);

    expect(block).toEqual({
      type: "cards",
      label: "くわしく読む",
      cards: [
        {
          href: BILL_URL,
          title: "なぜ高さ140m？",
          meta: "委員会の報告・2025年6月",
          teaser: "区の説明が読めます",
        },
        {
          href: OTHER_BILL_URL,
          title: "地権者の願いは？",
          meta: "",
          teaser: "",
        },
      ],
    });
  });

  it("index: 分野の見出しごとに、記事と補足を読む", () => {
    const [block] = parseColumnBlocks(`:::index 31本を、知りたいこと別に

### 高さ

- [なぜ高さ140m？](${BILL_URL})（2025年6月の委員会）

### 地権者の暮らしとお金

- [地権者の願いは？](${OTHER_BILL_URL})
:::`);

    expect(block).toEqual({
      type: "index",
      label: "31本を、知りたいこと別に",
      groups: [
        {
          title: "高さ",
          items: [
            {
              href: BILL_URL,
              title: "なぜ高さ140m？",
              meta: "2025年6月の委員会",
              teaser: "",
            },
          ],
        },
        {
          title: "地権者の暮らしとお金",
          items: [
            {
              href: OTHER_BILL_URL,
              title: "地権者の願いは？",
              meta: "",
              teaser: "",
            },
          ],
        },
      ],
    });
  });

  it("bars: 前の段落を要点、後ろの段落を注にして、棒の種類を読む", () => {
    const [block] = parseColumnBlocks(`:::bars 高さをくらべる
上限の140mは、キャロットタワーより16m高い

- 約80m｜低く太い形｜80｜案
- 124m｜キャロットタワー｜124
- 140m｜計画の上限｜140｜計画

点線は、まだ建っていないもの。
:::`);

    expect(block).toEqual({
      type: "bars",
      title: "高さをくらべる",
      lead: "上限の140mは、キャロットタワーより16m高い",
      bars: [
        { value: "約80m", label: "低く太い形", amount: 80, style: "alt" },
        {
          value: "124m",
          label: "キャロットタワー",
          amount: 124,
          style: "built",
        },
        { value: "140m", label: "計画の上限", amount: 140, style: "plan" },
      ],
      note: "点線は、まだ建っていないもの。",
    });
  });

  it("roles: 役割の表と、その下の道すじを読む", () => {
    const [block] = parseColumnBlocks(`:::roles だれが、何をするのか
- 区｜大枠を「都市計画」として決める
- 区議会｜報告を受けて質問する

住民が声を届ける道は2つ

- 意見書｜区に出す
- 陳情｜区議会に出す
:::`);

    expect(block).toEqual({
      type: "roles",
      title: "だれが、何をするのか",
      roles: [
        { name: "区", description: "大枠を「都市計画」として決める" },
        { name: "区議会", description: "報告を受けて質問する" },
      ],
      routesTitle: "住民が声を届ける道は2つ",
      routes: [
        { name: "意見書", description: "区に出す" },
        { name: "陳情", description: "区議会に出す" },
      ],
    });
  });

  it("ratio: 大きな数と、10個のうちいくつかを読む", () => {
    const [block] = parseColumnBlocks(`:::ratio 区に出された意見書
- 1,200｜通をこえる
- 8/10｜約8割が、反対や心配にふれていた

2026年9月に区が受け付けた意見書。
:::`);

    expect(block).toEqual({
      type: "ratio",
      title: "区に出された意見書",
      figure: "1,200",
      unit: "通をこえる",
      filled: 8,
      total: 10,
      statement: "約8割が、反対や心配にふれていた",
      note: "2026年9月に区が受け付けた意見書。",
    });
  });

  it("targets: 目標の移り変わりを、書いた順に読む", () => {
    const [block] = parseColumnBlocks(`:::targets 区が示した、決定の目標
先に延びたのは、3回目

- 2026年5月
- 2027年2月
:::`);

    expect(block).toEqual({
      type: "targets",
      title: "区が示した、決定の目標",
      lead: "先に延びたのは、3回目",
      targets: ["2026年5月", "2027年2月"],
    });
  });

  it("steps: 「いまここ」の行より後ろを、これからの予定として読む", () => {
    const [block] = parseColumnBlocks(`:::steps 手続きの道のり
- 2025年7月｜区が最初の案を示す
- いまここ｜2026年11月29日
- 2027年1月18日｜審議会に諮問｜予定
:::`);

    expect(block).toEqual({
      type: "steps",
      title: "手続きの道のり",
      steps: [
        {
          kind: "done",
          time: "2025年7月",
          text: "区が最初の案を示す",
          tag: "",
        },
        { kind: "now", time: "いまここ", text: "2026年11月29日", tag: "" },
        {
          kind: "next",
          time: "2027年1月18日",
          text: "審議会に諮問",
          tag: "予定",
        },
      ],
    });
  });

  it("end: 閉じる行なしで、1行だけで書ける", () => {
    expect(parseColumnBlocks("本文です。\n\n:::end\n\n## 続きを読む")).toEqual([
      { type: "markdown", markdown: "本文です。" },
      { type: "end" },
      { type: "markdown", markdown: "## 続きを読む" },
    ]);
  });

  it("欄の区切りは、半角の | でも読む", () => {
    const [block] = parseColumnBlocks(
      ":::voice 意見書|区が紹介\n「声です」\n:::"
    );

    expect(block).toMatchObject({ source: "意見書", note: "区が紹介" });
  });

  it("部品の名前のあとは、全角の空白でも区切れる", () => {
    const [block] = parseColumnBlocks(
      ":::voice　意見書｜区が紹介\n「声です」\n:::"
    );

    expect(block).toMatchObject({ type: "voice", source: "意見書" });
  });

  it("voice: 出どころを書かなければ、札と説明を空にする", () => {
    expect(parseColumnBlocks(":::voice\n「声です」\n:::")).toEqual([
      { type: "voice", quote: "「声です」", source: "", note: "" },
    ]);
  });

  it("部品の中で行を分けて書いた文は、つなげて1つの文にする", () => {
    expect(
      parseColumnBlocks(":::closing\n期待も不安も、\nこの街の声です。\n:::")
    ).toEqual([{ type: "closing", text: "期待も不安も、この街の声です。" }]);
  });

  it("index: 補足は半角のかっこでも、かっこなしでも読む", () => {
    const [block] = parseColumnBlocks(`:::index 一覧

### 分野

- [半角のかっこ](${BILL_URL})(2025年6月)
- [かっこなし](${OTHER_BILL_URL}) 2026年7月
:::`);

    expect(
      block.type === "index" ? block.groups[0].items.map((i) => i.meta) : []
    ).toEqual(["2025年6月", "2026年7月"]);
  });

  it("steps: 「いまここ」の行がなければ、すべて済んだこととして読む", () => {
    const [block] = parseColumnBlocks(
      ":::steps 道のり\n- 2025年7月｜素案\n- 2025年12月｜原案\n:::"
    );

    expect(
      block.type === "steps" ? block.steps.map((step) => step.kind) : []
    ).toEqual(["done", "done"]);
  });

  describe("書き方のまちがいは、部品の名前と理由を添えてエラーにする", () => {
    it.each([
      ["閉じ忘れ", ":::closing\nしめの一文です。", /:::closing.*閉じる :::/u],
      ["知らない部品", ":::unknown\n中身\n:::", /:::unknown.*この名前/u],
      [
        "部品の入れ子",
        ":::closing\n:::voice 意見書\n「声」\n:::\n:::",
        /:::closing.*次の部品/u,
      ],
      [
        "大文字の名前",
        ":::Closing\nしめの一文\n:::",
        /:::Closing.*読めません/u,
      ],
      ["数字つきの名前", ":::cards2 見出し\n:::", /:::cards2.*読めません/u],
      ["始まりのない閉じ", "本文です。\n\n:::", /「:::」.*対になる始まり/u],
      ["end のあとの閉じ", "本文です。\n\n:::end\n:::", /「:::」.*読めません/u],
      [
        "要点の箱が2つ",
        ":::summary 一\n1. **甲** 乙\n:::\n\n:::summary 二\n1. **丙** 丁\n:::",
        /:::summary.*1回だけ/u,
      ],
      ["記事の終わりが2つ", ":::end\n\n本文\n\n:::end", /:::end.*1回だけ/u],
      [
        "項目のない要点",
        ":::summary 状況\n:::",
        /:::summary.*項目がありません/u,
      ],
      [
        "太字のない要点",
        ":::summary 状況\n1. 計画は未定です。\n:::",
        /:::summary.*大事な文/u,
      ],
      [
        "見出しのない要点",
        ":::summary\n1. **甲** 乙\n:::",
        /:::summary.*見出し/u,
      ],
      [
        "画像のない場面",
        ":::scenes\n説明だけ\n:::",
        /:::scenes.*画像がありません/u,
      ],
      [
        "フォルダの外を指す画像",
        ":::scenes\n![絵](../secret.jpg)\n:::",
        /:::scenes.*ファイル名だけ/u,
      ],
      [
        "決めていない種類の画像",
        ":::scenes\n![絵](scene.gif)\n:::",
        /:::scenes.*ファイル名だけ/u,
      ],
      ["文のない声", ":::voice 意見書｜区が紹介\n:::", /:::voice.*引用する文/u],
      [
        "中身のない記事カード",
        ":::cards くわしく読む\n:::",
        /:::cards.*箇条書き/u,
      ],
      [
        "行の頭の - を忘れた記事カード",
        `:::cards くわしく読む\n- [一](${BILL_URL})\n[二](${OTHER_BILL_URL})\n:::`,
        /:::cards.*箇条書き/u,
      ],
      [
        "このサイトの、記事でないページへの記事カード",
        ":::cards くわしく読む\n- [学ぶ](https://civictech-setagaya.org/learn)\n:::",
        /:::cards.*サイト内の記事（\/bills\/<ID>）か、サイトの外のページ/u,
      ],
      [
        "https でないページへの記事カード",
        ":::cards くわしく読む\n- [古いページ](http://example.com/)\n:::",
        /:::cards.*サイトの外のページ（https:\/\/…）/u,
      ],
      [
        "サイトの外のページを入れた一覧",
        ":::index 一覧\n\n### 分野\n\n- [特設サイト](https://moshimo.civictech-setagaya.org/)\n:::",
        /:::index.*サイト内の記事（\/bills\/<ID>）へのリンク/u,
      ],
      [
        "かっこをふくむ URL の記事カード",
        ":::cards\n- [資料](https://example.jp/a_(1).pdf)｜資料\n:::",
        /:::cards.*「｜」で区切って/u,
      ],
      [
        "画像のない絵",
        ":::photo\n説明だけ\n:::",
        /:::photo.*画像がありません/u,
      ],
      [
        "画像が2枚ある絵",
        ":::photo\n![一](site-a.jpg)\n![二](site-b.jpg)\n:::",
        /:::photo.*1枚だけ/u,
      ],
      [
        "フォルダの外を指す絵",
        ":::photo\n![絵](../secret.jpg)\n:::",
        /:::photo.*ファイル名だけ/u,
      ],
      [
        "リンクのない記事カード",
        ":::cards くわしく読む\n- 題名だけ\n:::",
        /:::cards.*\[題名\]\(URL\)/u,
      ],
      [
        "分野より前に記事がある一覧",
        `:::index 一覧\n- [記事](${BILL_URL})\n:::`,
        /:::index.*### 分野/u,
      ],
      ["分野のない一覧", ":::index 一覧\n:::", /:::index.*分野がありません/u],
      [
        "数のない棒",
        ":::bars 高さ\n- 140m｜計画の上限｜高い\n:::",
        /:::bars.*表示する値｜名前｜数/u,
      ],
      [
        "桁区切りつきの数の棒",
        ":::bars 通数\n- 1,200通｜意見書｜1,200\n:::",
        /:::bars.*表示する値｜名前｜数/u,
      ],
      [
        "0の棒",
        ":::bars 高さ\n- 0m｜なし｜0\n:::",
        /:::bars.*表示する値｜名前｜数/u,
      ],
      [
        "知らない棒の種類",
        ":::bars 高さ\n- 140m｜計画の上限｜140｜未定\n:::",
        /:::bars.*「計画」か「案」/u,
      ],
      [
        "棒の箇条書きが2つ",
        ":::bars 高さ\n- 140m｜計画｜140\n\n注です。\n\n- 80m｜案｜80\n:::",
        /:::bars.*の順に/u,
      ],
      ["説明のない役割", ":::roles 役割\n- 区\n:::", /:::roles.*名前｜説明/u],
      [
        "塗る数が全体をこえる割合",
        ":::ratio 意見書\n- 1,200｜通\n- 12/10｜多い\n:::",
        /:::ratio.*塗る数\/全体の数/u,
      ],
      [
        "全体が0の割合",
        ":::ratio 意見書\n- 1,200｜通\n- 8/0｜説明\n:::",
        /:::ratio.*全体の数/u,
      ],
      [
        "全体が多すぎる割合",
        ":::ratio 意見書\n- 1,200｜通\n- 960/1200｜説明\n:::",
        /:::ratio.*20まで/u,
      ],
      [
        "1行しかない割合",
        ":::ratio 意見書\n- 1,200｜通\n:::",
        /:::ratio.*2行/u,
      ],
      [
        "下に注を書いた目標",
        ":::targets 目標\n- 2026年5月\n\n注です。\n:::",
        /:::targets.*の順に/u,
      ],
      [
        "出来事のない道のり",
        ":::steps 道のり\n- 2025年7月\n:::",
        /:::steps.*時期｜出来事/u,
      ],
      [
        "見出しのない道のり",
        ":::steps\n- 2025年7月｜素案\n:::",
        /:::steps.*見出し/u,
      ],
      ["文のないしめ", ":::closing\n\n:::", /:::closing.*文がありません/u],
    ])("%s", (_name, body, message) => {
      expect(() => parseColumnBlocks(body)).toThrowError(message);
    });
  });
});
