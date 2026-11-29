// @vitest-environment jsdom

import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { parseColumnBillLink } from "../../shared/utils/column-bill-links";
import { parseColumnSource } from "../../shared/utils/parse-column-source";
import { readColumnsFromDirectory } from "../loaders/get-columns";
import { ColumnArticle } from "./column-article";

const AUTHOR = "雄倉和輝（おぐら かずき）";
const PUBLISHED_ID = "1b5cfec5-cab2-4eb1-b826-4020eb0acff7";
const DRAFT_ID = "5877295e-96f6-44fa-a39e-ba1b150a05e5";
const SITE = "https://civictech-setagaya.org";
const SHARE_URL = `${SITE}/columns/ekimae-keikaku`;

const column = parseColumnSource(
  "ekimae-keikaku",
  `---
title: "駅前の計画、いまどうなってる？"
author: "${AUTHOR}"
created: 2026-11-29
updated: 2026-11-29
eyecatch: eyecatch.jpg
eyecatchAlt: "光る枠で描かれた高い建物"
eyecatchCaption: "動画の一場面。建物の形はイメージです。"
quoteHeadingLabel: "動画に届いたコメントから"
---

# 駅前の計画、いまどうなってる？

${AUTHOR}　2026年11月29日

:::summary 先に、いまの状況を3つだけ
1. **計画は、まだ決まっていません。** 2026年11月29日の時点の話です。
:::

区が高さをどう説明してきたかは、[委員会の記事](${SITE}/bills/${DRAFT_ID})にまとめました。陳情の審査は[陳情の記事](${SITE}/bills/${PUBLISHED_ID})で読めます。議事録は[区の審議会のページ](https://www.city.setagaya.lg.jp/02008/3676.html)にあります。

:::scenes
![見上げた高いビル](scene-tower.jpg)

動画の場面です。
:::

:::photo
![模型の街に立つ高い建物](site-dawn.jpg)

特設サイトの模型から。
:::

:::cards
- [まだ建っていない140メートルの一日](https://moshimo.civictech-setagaya.org/)｜特設サイト｜模型の街で見られます
:::

## 気がかりを、記録で確かめる

### まず、なぜ140mなのか

### 「ビル風が心配」

:::voice 意見書｜区が2026年9月の委員会で紹介
「朝のラッシュはさらに混むでしょう」
:::

:::cards くわしく読む
- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})｜委員会の報告・2025年6月｜区の説明が読めます
- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})｜陳情の審査・2026年7月｜議員それぞれの態度です
:::

:::closing
期待も不安も、この街で暮らしてきた人の声です。
:::

:::end

## 続きを読む

:::index 知りたいこと別に

### 高さ

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）

### 地権者の暮らしとお金

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})（2026年7月の陳情の審査）
:::

---

## 作り手向けメモ（記事には載せません）

- 公開の前に、下書きの公開が要ります。
`
);

/** サイト内の記事へのリンク（閉じた一覧の中もふくむ）の行き先 */
function getBillHrefs(container: HTMLElement): string[] {
  return [...container.querySelectorAll('a[href^="/bills/"]')].map(
    (link) => link.getAttribute("href") ?? ""
  );
}

function renderArticle(publishedBillIds: string[] = [PUBLISHED_ID]) {
  return render(
    <ColumnArticle
      column={column}
      publishedBillIds={new Set(publishedBillIds)}
      shareUrl={SHARE_URL}
    />
  );
}

describe("ColumnArticle", () => {
  it("見出し画像を、説明文つきで出す", () => {
    renderArticle();

    expect(
      screen.getByRole("img", { name: "光る枠で描かれた高い建物" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("動画の一場面。建物の形はイメージです。")
    ).toBeInTheDocument();
  });

  it("題名の下に、作者のアイコン・名前・読み・日付・読む時間を出す", () => {
    renderArticle();

    const header = screen
      .getByRole("heading", { level: 1, name: column.title })
      .closest("header");
    if (!header) {
      throw new Error("題名を入れるヘッダーが見つかりません");
    }
    expect(
      within(header).getByRole("img", { name: "雄倉和輝の写真" })
    ).toBeInTheDocument();
    expect(within(header).getByText("雄倉和輝")).toBeInTheDocument();
    expect(within(header).getByText("おぐら かずき")).toBeInTheDocument();
    expect(within(header).getByText("2026年11月29日")).toHaveAttribute(
      "datetime",
      "2026-11-29"
    );
    expect(within(header).getByText(/読むのに約1分/u)).toBeInTheDocument();
    expect(within(header).queryByText(/更新/u)).not.toBeInTheDocument();
    // 本文の先頭にあった題名と署名の行は、二重に出さない
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByText(/2026年11月29日/u)).toHaveLength(2);
  });

  it("あとで直した記事には、更新した日も出す", () => {
    render(
      <ColumnArticle
        column={{ ...column, updated: "2027-01-18" }}
        publishedBillIds={new Set<string>()}
        shareUrl={SHARE_URL}
      />
    );

    expect(screen.getByText("2027年1月18日")).toHaveAttribute(
      "datetime",
      "2027-01-18"
    );
  });

  it("「いまの状況」の箱を、目次より前に出す", () => {
    renderArticle();

    const summaryHeading = screen.getByRole("heading", {
      name: "先に、いまの状況を3つだけ",
    });
    const toc = screen.getByRole("navigation", { name: "目次" });
    expect(
      summaryHeading.compareDocumentPosition(toc) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      screen.getByText("計画は、まだ決まっていません。")
    ).toBeInTheDocument();
  });

  it("目次から、本文の見出しへ進める", () => {
    renderArticle();

    const toc = screen.getByRole("navigation", { name: "目次" });
    const entries = within(toc).getAllByRole("link");
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "気がかりを、記録で確かめる",
      "まず、なぜ140mなのか",
      "「ビル風が心配」",
      "続きを読む",
    ]);
    for (const entry of entries) {
      const id = entry.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(id)).toHaveTextContent(
        entry.textContent ?? ""
      );
    }
  });

  it("かぎかっこで始まる小見出しだけ、札つきのふきだしにする", () => {
    renderArticle();

    const quoteHeading = screen.getByRole("heading", {
      level: 3,
      name: "「ビル風が心配」",
    });
    expect(quoteHeading.parentElement).toHaveTextContent(
      "動画に届いたコメントから"
    );
    expect(screen.getAllByText("動画に届いたコメントから")).toHaveLength(1);
    // 目次の行き先（id）は、ふきだしでは札ごと包んだ枠に、ふつうの小見出しでは見出しそのものにつく
    expect(quoteHeading.parentElement).toHaveAttribute("id");
    expect(
      screen.getByRole("heading", { level: 3, name: "まず、なぜ140mなのか" })
    ).toHaveAttribute("id");
  });

  it("動画の場面と、声の引用を出す", () => {
    renderArticle();

    expect(
      screen.getByRole("img", { name: "見上げた高いビル" })
    ).toBeInTheDocument();
    expect(screen.getByText("動画の場面です。")).toBeInTheDocument();
    const quote = screen.getByText("「朝のラッシュはさらに混むでしょう」");
    expect(quote.closest("figure")).toHaveTextContent(
      "意見書区が2026年9月の委員会で紹介"
    );
  });

  it("横長の絵を、説明文つきで出す", () => {
    renderArticle();

    const photo = screen.getByRole("img", { name: "模型の街に立つ高い建物" });
    expect(photo.getAttribute("src")).toContain("site-dawn.jpg");
    expect(photo.closest("figure")).toHaveTextContent("特設サイトの模型から。");
  });

  it("サイトの外へのカードは、どの記事も公開されていなくても出し、別のタブで開く", () => {
    renderArticle([]);

    const card = screen.getByRole("link", {
      name: /特設サイト.*まだ建っていない140メートルの一日.*模型の街で見られます/u,
    });
    expect(card).toHaveAttribute(
      "href",
      "https://moshimo.civictech-setagaya.org/"
    );
    expect(card).toHaveAttribute("target", "_blank");
    expect(card).toHaveAttribute("rel", "noopener noreferrer");
    expect(card).toHaveTextContent("（別のタブで開きます）");
  });

  it("題名の下の作者のアイコンは先に読みこみ、記事の終わりのほうは遅らせる", () => {
    renderArticle();

    const [bylineAvatar, cardAvatar] = screen.getAllByRole("img", {
      name: "雄倉和輝の写真",
    });
    expect(bylineAvatar.closest("header")).not.toBeNull();
    expect(bylineAvatar).not.toHaveAttribute("loading", "lazy");
    expect(cardAvatar.closest("aside")).not.toBeNull();
    expect(cardAvatar).toHaveAttribute("loading", "lazy");
  });

  it("公開されている記事へは、本文・カード・一覧からサイト内リンクで送る", () => {
    renderArticle();

    expect(screen.getByRole("link", { name: "陳情の記事" })).toHaveAttribute(
      "href",
      `/bills/${PUBLISHED_ID}`
    );
    const card = screen.getByRole("link", {
      name: /陳情の審査・2026年7月.*地権者の願いは？.*議員それぞれの態度です/u,
    });
    expect(card).toHaveAttribute("href", `/bills/${PUBLISHED_ID}`);
    // サイト内の記事へのカードは、同じタブで開く
    expect(card).not.toHaveAttribute("target");
    expect(
      screen.getByRole("link", {
        name: /地権者の願いは？.*2026年7月の陳情の審査/u,
      })
    ).toHaveAttribute("href", `/bills/${PUBLISHED_ID}`);
  });

  it("公開されていない記事は、本文では文字にし、カードと一覧では出さない", () => {
    const { container } = renderArticle();

    expect(
      screen.queryByRole("link", { name: "委員会の記事" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/委員会の記事にまとめました。/u)
    ).toBeInTheDocument();
    expect(screen.queryByText(/なぜ高さ140m？/u)).not.toBeInTheDocument();
    expect(screen.queryByText("高さ")).not.toBeInTheDocument();
    expect(screen.getByText("地権者の暮らしとお金")).toBeInTheDocument();
    expect(new Set(getBillHrefs(container))).toEqual(
      new Set([`/bills/${PUBLISHED_ID}`])
    );
  });

  it("どの記事も公開されていなければ、カードと一覧を見出しの札ごと出さない", () => {
    const { container } = renderArticle([]);

    expect(screen.queryByText("くわしく読む")).not.toBeInTheDocument();
    expect(screen.queryByText("知りたいこと別に")).not.toBeInTheDocument();
    expect(getBillHrefs(container)).toEqual([]);
  });

  it("一覧は分野ごとに開閉でき、出ている本数を添える", () => {
    renderArticle();

    const group = screen.getByText("地権者の暮らしとお金").closest("details");
    expect(group).not.toHaveAttribute("open");
    expect(group?.querySelector("summary")).toHaveTextContent("1本");
  });

  it("サイトの外へのリンクは、別のタブで開く", () => {
    renderArticle();

    const link = screen.getByRole("link", { name: "区の審議会のページ" });
    expect(link).toHaveAttribute(
      "href",
      "https://www.city.setagaya.lg.jp/02008/3676.html"
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("記事の終わりに共有と「書いた人」を出し、その下に続きの案内を置く", () => {
    renderArticle();

    const xLink = screen.getByRole("link", { name: "X で共有" });
    expect(
      new URL(xLink.getAttribute("href") ?? "").searchParams.get("url")
    ).toBe(SHARE_URL);
    expect(screen.getByRole("link", { name: "LINE で送る" })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent(SHARE_URL))
    );
    expect(
      screen.getByRole("button", { name: "リンクをコピー" })
    ).toBeInTheDocument();

    const authorCard = screen.getByText("書いた人").closest("aside");
    expect(authorCard).toHaveTextContent("雄倉和輝");
    expect(authorCard).toHaveTextContent("東京大学教育学部卒業");
    const nextHeading = screen.getByRole("heading", { name: "続きを読む" });
    expect(
      authorCard &&
        authorCard.compareDocumentPosition(nextHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("記事の終わりの印（:::end）がなければ、共有と「書いた人」をいちばん下に1回だけ出す", () => {
    const withoutEnd = parseColumnSource(
      "no-end",
      `---\ntitle: 題名\nauthor: ${AUTHOR}\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n本文です。\n\n## 最後の見出し\n\n最後の段落です。`
    );
    render(
      <ColumnArticle
        column={withoutEnd}
        publishedBillIds={new Set<string>()}
        shareUrl={SHARE_URL}
      />
    );

    expect(screen.getAllByRole("link", { name: "X で共有" })).toHaveLength(1);
    const authorLabels = screen.getAllByText("書いた人");
    expect(authorLabels).toHaveLength(1);
    expect(
      screen
        .getByText("最後の段落です。")
        .compareDocumentPosition(authorLabels[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("ふきだしの札を指定しなければ、ふきだしだけを出す", () => {
    render(
      <ColumnArticle
        column={{ ...column, quoteHeadingLabel: null }}
        publishedBillIds={new Set<string>()}
        shareUrl={SHARE_URL}
      />
    );

    expect(
      screen.getByRole("heading", { level: 3, name: "「ビル風が心配」" })
    ).toBeInTheDocument();
    expect(
      screen.queryByText("動画に届いたコメントから")
    ).not.toBeInTheDocument();
  });

  it("紹介の登録がない作者は、写真と紹介文を出さずに名前だけを出す", () => {
    render(
      <ColumnArticle
        column={{ ...column, author: "山田太郎（やまだ たろう）" }}
        publishedBillIds={new Set<string>()}
        shareUrl={SHARE_URL}
      />
    );

    expect(screen.queryByRole("img", { name: /の写真$/u })).toBeNull();
    const authorCard = screen.getByText("書いた人").closest("aside");
    expect(authorCard).toHaveTextContent("山田太郎");
    expect(authorCard).toHaveTextContent("やまだ たろう");
    expect(authorCard).not.toHaveTextContent("東京大学");
  });

  it("作り手向けメモを出さない", () => {
    const { container } = renderArticle();

    expect(container).not.toHaveTextContent("作り手向けメモ");
    expect(container).not.toHaveTextContent("下書きの公開が要ります");
  });

  it("読みものの一覧へ戻れる", () => {
    renderArticle();

    expect(
      screen.getByRole("link", { name: "読みものの一覧へ" })
    ).toHaveAttribute("href", "/columns");
  });
});

describe("ColumnArticle（リポジトリに置いた記事）", () => {
  const columns = readColumnsFromDirectory(
    path.resolve(__dirname, "../../content")
  );

  it.each(
    columns.map((item) => [item.slug, item] as const)
  )("%s: どの記事も公開されていなくても、サイト内の記事へのリンクを出さずに表示できる", (_slug, item) => {
    const { container } = render(
      <ColumnArticle
        column={item}
        publishedBillIds={new Set<string>()}
        shareUrl={`${SITE}/columns/${item.slug}`}
      />
    );

    expect(getBillHrefs(container)).toEqual([]);
    expect(container).not.toHaveTextContent("作り手向けメモ");
  });

  it.each(
    columns.map((item) => [item.slug, item] as const)
  )("%s: リンク先がすべて公開されていれば、そのすべてへサイト内リンクで送る", (_slug, item) => {
    const { container } = render(
      <ColumnArticle
        column={item}
        publishedBillIds={new Set(item.billIds)}
        shareUrl={`${SITE}/columns/${item.slug}`}
      />
    );

    const linkedBillIds = new Set(
      getBillHrefs(container).map((href) => parseColumnBillLink(href)?.billId)
    );
    expect(linkedBillIds).toEqual(new Set(item.billIds));
  });
});
