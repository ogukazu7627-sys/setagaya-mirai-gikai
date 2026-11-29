// @vitest-environment jsdom

import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { parseColumnSource } from "../../shared/utils/parse-column-source";
import { readColumnsFromDirectory } from "../loaders/get-columns";
import { ColumnArticle } from "./column-article";

const AUTHOR = "雄倉和輝（おぐら かずき）";
const PUBLISHED_ID = "1b5cfec5-cab2-4eb1-b826-4020eb0acff7";
const DRAFT_ID = "5877295e-96f6-44fa-a39e-ba1b150a05e5";
const SITE = "https://civictech-setagaya.org";

const column = parseColumnSource(
  "ekimae-keikaku",
  `---
title: "駅前の計画、いまどうなってる？"
author: "${AUTHOR}"
created: 2026-11-29
updated: 2026-11-29
---

# 駅前の計画、いまどうなってる？

${AUTHOR}　2026年11月29日

区が高さをどう説明してきたかは、[なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})にまとめました。陳情の審査は[地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})で読めます。議事録は[区の審議会のページ](https://www.city.setagaya.lg.jp/02008/3676.html)にあります。

## 続きを読む

### 高さ

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）

### 地権者の暮らしとお金

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})（2026年7月の陳情の審査）

---

## 作り手向けメモ（記事には載せません）

- 公開の前に、下書きの公開が要ります。
`
);

describe("ColumnArticle", () => {
  it("題名の下に、作者名と日付を出す", () => {
    render(
      <ColumnArticle column={column} publishedBillIds={new Set<string>()} />
    );

    const header = screen
      .getByRole("heading", { level: 1, name: column.title })
      .closest("header");
    if (!header) {
      throw new Error("題名を入れるヘッダーが見つかりません");
    }
    expect(within(header).getByText(AUTHOR)).toBeInTheDocument();
    expect(within(header).getByText("2026年11月29日")).toHaveAttribute(
      "datetime",
      "2026-11-29"
    );
    expect(within(header).queryByText(/更新/u)).not.toBeInTheDocument();
    // 本文の先頭にあった題名と署名の行は、二重に出さない
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByText(/2026年11月29日/u)).toHaveLength(1);
  });

  it("あとで直した記事には、更新した日も出す", () => {
    render(
      <ColumnArticle
        column={{ ...column, updated: "2027-01-18" }}
        publishedBillIds={new Set<string>()}
      />
    );

    expect(screen.getByText("2027年1月18日")).toHaveAttribute(
      "datetime",
      "2027-01-18"
    );
  });

  it("公開されている記事へは、サイト内リンクで送る", () => {
    render(
      <ColumnArticle
        column={column}
        publishedBillIds={new Set([PUBLISHED_ID])}
      />
    );

    const links = screen.getAllByRole("link", { name: "地権者の願いは？" });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute("href", `/bills/${PUBLISHED_ID}`);
      expect(link).not.toHaveAttribute("target");
    }
  });

  it("公開されていない記事へのリンクは文字にして、一覧の行は出さない", () => {
    render(
      <ColumnArticle
        column={column}
        publishedBillIds={new Set([PUBLISHED_ID])}
      />
    );

    expect(
      screen.queryByRole("link", { name: "なぜ高さ140m？" })
    ).not.toBeInTheDocument();
    // 本文の中では、リンクを外した文字として残る
    expect(
      screen.getByText(/なぜ高さ140m？にまとめました。/u)
    ).toBeInTheDocument();
    // 一覧の行と、中身がなくなった見出しは出ない
    expect(screen.queryByText(/2025年6月の委員会/u)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "高さ" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "地権者の暮らしとお金" })
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).not.toContain(DRAFT_ID);
    }
  });

  it("サイトの外へのリンクは、別のタブで開く", () => {
    render(
      <ColumnArticle column={column} publishedBillIds={new Set<string>()} />
    );

    const link = screen.getByRole("link", { name: "区の審議会のページ" });
    expect(link).toHaveAttribute(
      "href",
      "https://www.city.setagaya.lg.jp/02008/3676.html"
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("作り手向けメモを出さない", () => {
    const { container } = render(
      <ColumnArticle column={column} publishedBillIds={new Set<string>()} />
    );

    expect(container).not.toHaveTextContent("作り手向けメモ");
    expect(container).not.toHaveTextContent("下書きの公開が要ります");
  });

  it("読みものの一覧と、議会の記事へ進める", () => {
    render(
      <ColumnArticle column={column} publishedBillIds={new Set<string>()} />
    );

    for (const link of screen.getAllByRole("link", {
      name: "読みものの一覧へ",
    })) {
      expect(link).toHaveAttribute("href", "/columns");
    }
    expect(
      screen.getByRole("link", { name: "議会の記事を探す" })
    ).toHaveAttribute("href", "/bills");
  });
});

describe("ColumnArticle（リポジトリに置いた1本目の記事）", () => {
  const firstColumn = readColumnsFromDirectory(
    path.resolve(__dirname, "../../content")
  ).find((item) => item.slug === "chitose-karasuyama-140m");

  if (!firstColumn) {
    throw new Error("1本目の記事が見つかりません");
  }

  it("どの記事も公開されていなければ、サイト内の記事へのリンクを1つも出さない", () => {
    const { container } = render(
      <ColumnArticle
        column={firstColumn}
        publishedBillIds={new Set<string>()}
      />
    );

    const billLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.includes("/bills/"));
    expect(billLinks).toHaveLength(0);
    expect(container).not.toHaveTextContent("作り手向けメモ");
    // 行のない箇条書きを残さない
    for (const list of screen.queryAllByRole("list")) {
      expect(within(list).queryAllByRole("listitem").length).toBeGreaterThan(0);
    }
  });

  it("リンク先がすべて公開されていれば、そのすべてへサイト内リンクで送る", () => {
    render(
      <ColumnArticle
        column={firstColumn}
        publishedBillIds={new Set(firstColumn.billIds)}
      />
    );

    const linkedBillIds = new Set(
      screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("href") ?? "")
        .filter((href) => href.startsWith("/bills/"))
        .map((href) => href.replace("/bills/", ""))
    );
    expect(linkedBillIds).toEqual(new Set(firstColumn.billIds));
  });
});
