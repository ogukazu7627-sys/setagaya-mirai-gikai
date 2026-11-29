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
  body: "本文です。",
  billIds: [],
};

describe("ColumnsPage", () => {
  it("記事ごとに、題名・説明・作者名・日付を出して記事ページへ送る", () => {
    render(<ColumnsPage columns={[column]} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "読みもの" })
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: new RegExp(column.title) });
    expect(link).toHaveAttribute("href", "/columns/chitose-karasuyama-140m");
    expect(link).toHaveTextContent(column.description);
    expect(link).toHaveTextContent("雄倉和輝（おぐら かずき）");
    expect(screen.getByText("2026年11月29日")).toHaveAttribute(
      "datetime",
      "2026-11-29"
    );
  });

  it("記事がないときは、その旨を出す", () => {
    render(<ColumnsPage columns={[]} />);

    expect(screen.getByText("まだ記事がありません。")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
