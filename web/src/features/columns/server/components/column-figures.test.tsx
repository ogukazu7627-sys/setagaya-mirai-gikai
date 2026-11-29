// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BlockOf, ColumnBlock } from "../../shared/types";
import { parseColumnBlocks } from "../../shared/utils/parse-column-blocks";
import { ColumnClosing } from "./column-blocks";
import {
  ColumnBarsFigure,
  ColumnRatioFigure,
  ColumnRolesFigure,
  ColumnStepsFigure,
  ColumnTargetsFigure,
} from "./column-figures";

/** 題（figcaption）から、その図（figure）を探す */
function getFigure(title: string): HTMLElement {
  const figure = screen.getByText(title).closest("figure");
  if (!figure || screen.getByText(title).tagName !== "FIGCAPTION") {
    throw new Error(`「${title}」を題にした図が見つかりません`);
  }
  return figure;
}

function parseBlock<T extends ColumnBlock["type"]>(
  type: T,
  body: string
): BlockOf<T> {
  const [block] = parseColumnBlocks(body);
  if (block.type !== type) {
    throw new Error(`${type} の部品として読めませんでした`);
  }
  return block as BlockOf<T>;
}

describe("ColumnBarsFigure", () => {
  const block = parseBlock(
    "bars",
    `:::bars 高さをくらべる
上限の140mは、キャロットタワーより16m高い

- 約80m｜低く太い形｜80｜案
- 124m｜キャロットタワー｜124
- 140m｜計画の上限｜140｜計画

点線は、まだ建っていないもの。
:::`
  );

  it("題・要点・注と、値と名前を出す", () => {
    render(<ColumnBarsFigure block={block} />);

    const figure = getFigure("高さをくらべる");
    expect(figure).toHaveTextContent(
      "上限の140mは、キャロットタワーより16m高い"
    );
    expect(figure).toHaveTextContent("点線は、まだ建っていないもの。");
    for (const text of ["約80m", "124m", "140m", "キャロットタワー"]) {
      expect(within(figure).getByText(text)).toBeInTheDocument();
    }
  });

  it("いちばん高い棒を基準に、数に比例した高さにする", () => {
    render(<ColumnBarsFigure block={block} />);

    const chart = screen.getByRole("img", {
      name: "高さをくらべる。低く太い形は約80m、キャロットタワーは124m、計画の上限は140m",
    });
    const heights = [...chart.querySelectorAll("i")].map(
      (bar) => (bar as HTMLElement).style.height
    );
    expect(heights).toEqual(["128px", "198px", "224px"]);
  });
});

describe("ColumnRolesFigure", () => {
  it("役割の表と、その下の道すじを出す", () => {
    render(
      <ColumnRolesFigure
        block={parseBlock(
          "roles",
          `:::roles だれが、何をするのか
- 区｜大枠を決める
- 区議会｜報告を受けて質問する

住民が声を届ける道は2つ

- 意見書｜区に出す
:::`
        )}
      />
    );

    const figure = getFigure("だれが、何をするのか");
    expect(within(figure).getByText("区議会")).toBeInTheDocument();
    expect(
      within(figure).getByText("報告を受けて質問する")
    ).toBeInTheDocument();
    expect(
      within(figure).getByText("住民が声を届ける道は2つ")
    ).toBeInTheDocument();
    expect(within(figure).getByRole("listitem")).toHaveTextContent(
      "意見書区に出す"
    );
  });
});

describe("ColumnRatioFigure", () => {
  it("大きな数と、全体のうち塗った数を出す", () => {
    render(
      <ColumnRatioFigure
        block={parseBlock(
          "ratio",
          `:::ratio 区に出された意見書
- 1,200｜通をこえる
- 8/10｜約8割が、反対や心配にふれていた

2026年9月に区が受け付けた意見書。
:::`
        )}
      />
    );

    const figure = getFigure("区に出された意見書");
    expect(figure).toHaveTextContent("1,200通をこえる");
    expect(figure).toHaveTextContent("約8割が、反対や心配にふれていた");
    expect(figure).toHaveTextContent("2026年9月に区が受け付けた意見書。");
    const dots = [
      ...screen
        .getByRole("img", { name: "10個のうち8個が塗られている" })
        .querySelectorAll("i"),
    ];
    expect(dots).toHaveLength(10);
    expect(
      dots.filter((dot) => dot.className.includes("bg-primary-strong"))
    ).toHaveLength(8);
  });
});

describe("ColumnTargetsFigure", () => {
  it("最後の目標だけを今のものとして出し、それより前は取り消す", () => {
    render(
      <ColumnTargetsFigure
        block={parseBlock(
          "targets",
          `:::targets 区が示した、決定の目標
先に延びたのは、3回目

- 2026年5月
- 2026年9月
- 2027年2月
:::`
        )}
      />
    );

    const figure = getFigure("区が示した、決定の目標");
    expect(figure).toHaveTextContent("先に延びたのは、3回目");
    expect(
      [...figure.querySelectorAll("s")].map((target) => target.textContent)
    ).toEqual(["2026年5月", "2026年9月"]);
    expect(within(figure).getByText("2027年2月").tagName).toBe("SPAN");
  });
});

describe("ColumnStepsFigure", () => {
  it("道のりを順に出し、いまの位置と予定の札を添える", () => {
    render(
      <ColumnStepsFigure
        block={parseBlock(
          "steps",
          `:::steps 手続きの道のり
- 2025年7月｜区が最初の案を示す
- いまここ｜2026年11月29日
- 2027年1月18日｜審議会に諮問｜予定
:::`
        )}
      />
    );

    const figure = getFigure("手続きの道のり");
    expect(
      within(figure)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual([
      "2025年7月区が最初の案を示す",
      "いまここ　2026年11月29日",
      "2027年1月18日審議会に諮問予定",
    ]);
    expect(within(figure).getByText("予定").tagName).toBe("I");
  });
});

describe("ColumnClosing", () => {
  it("しめの一文を出す", () => {
    render(
      <ColumnClosing
        block={parseBlock(
          "closing",
          ":::closing\n期待も不安も、この街の声です。\n:::"
        )}
      />
    );

    expect(
      screen.getByText("期待も不安も、この街の声です。")
    ).toBeInTheDocument();
  });
});
