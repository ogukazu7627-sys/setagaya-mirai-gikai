// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Column } from "../../shared/types";
import { ColumnsPage } from "./columns-page";

const column: Column = {
  slug: "chitose-karasuyama-140m",
  title: "千歳烏山のタワマン計画、結局いまどうなってる？",
  author: "雄倉和輝（おぐら かずき）",
  created: "2026-11-29",
  updated: "2026-11-29",
  description: "千歳烏山駅の南側に、高さ140mまでのビルを建てる計画があります。",
  eyecatch: {
    fileName: "eyecatch.jpg",
    alt: "光る枠で描かれた高い建物",
    caption: "",
  },
  quoteHeadingLabel: null,
  blocks: [{ type: "markdown", markdown: "本文です。" }],
  billIds: [],
  readingMinutes: 12,
};

describe("ColumnsPage", () => {
  it("記事ごとに、見出し画像・題名・説明を出して記事ページへ送る", () => {
    const { container } = render(<ColumnsPage columns={[column]} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "読みもの" })
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: new RegExp(column.title) });
    expect(link).toHaveAttribute("href", "/columns/chitose-karasuyama-140m");
    expect(link).toHaveTextContent(column.description);
    expect(
      container.querySelector(
        'img[src*="chitose-karasuyama-140m%2Feyecatch.jpg"]'
      )
    ).toBeInTheDocument();
  });

  it("作者のアイコン・名前・日付・読む時間を出す", () => {
    render(<ColumnsPage columns={[column]} />);

    expect(
      screen.getByRole("img", { name: "雄倉和輝の写真" })
    ).toBeInTheDocument();
    expect(screen.getByText("雄倉和輝")).toBeInTheDocument();
    expect(screen.getByText("2026年11月29日")).toHaveAttribute(
      "datetime",
      "2026-11-29"
    );
    expect(screen.getByText(/読むのに約12分/u)).toBeInTheDocument();
  });

  it("見出し画像のない記事も出せる", () => {
    const { container } = render(
      <ColumnsPage columns={[{ ...column, eyecatch: null }]} />
    );

    expect(
      screen.getByRole("link", { name: new RegExp(column.title) })
    ).toBeInTheDocument();
    expect(container.querySelector('img[src*="eyecatch"]')).toBeNull();
  });

  it("記事がないときは、その旨を出す", () => {
    render(<ColumnsPage columns={[]} />);

    expect(screen.getByText("まだ記事がありません。")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
