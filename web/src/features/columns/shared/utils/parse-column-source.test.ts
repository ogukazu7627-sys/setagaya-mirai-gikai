import { describe, expect, it } from "vitest";
import {
  buildColumnDescription,
  parseColumnSource,
  splitColumnFrontmatter,
  stripAuthorNotes,
  stripLeadingTitleAndByline,
} from "./parse-column-source";

const AUTHOR = "雄倉和輝（おぐら かずき）";
const PUBLISHED_BILL_URL =
  "https://civictech-setagaya.org/bills/5877295e-96f6-44fa-a39e-ba1b150a05e5";

const SOURCE = `---
title: "駅前の計画、いまどうなってる？"
author: "${AUTHOR}"
created: 2026-11-29
updated: 2026-12-03
tags:
  - みらい議会
  - 読みもの
related:
  - 別のノート
status: draft
---

# 駅前の計画、いまどうなってる？

${AUTHOR}　2026年11月29日

駅の南側に、**高いビル**を建てる計画があります。くわしくは[委員会の記事](${PUBLISHED_BILL_URL})にまとめました。

## 先に、いまの状況

- 計画は、まだ決まっていません。

---

## 作り手向けメモ（記事には載せません）

- 題名の別案があります。
- 公開の前に確かめることがあります。
`;

describe("splitColumnFrontmatter", () => {
  it("1行の key: value だけを読み、リストは読みとばす", () => {
    const { fields, body } = splitColumnFrontmatter(SOURCE);

    expect(fields).toEqual({
      title: "駅前の計画、いまどうなってる？",
      author: AUTHOR,
      created: "2026-11-29",
      updated: "2026-12-03",
      status: "draft",
    });
    expect(body.startsWith("\n# 駅前の計画")).toBe(true);
  });

  it("引用符の中のエスケープと、一重引用符を外す", () => {
    const { fields } = splitColumnFrontmatter(
      `---\ntitle: "「140m」は \\"上限\\" の話"\nauthor: 'O''Brien'\n---\n本文`
    );

    expect(fields.title).toBe('「140m」は "上限" の話');
    expect(fields.author).toBe("O'Brien");
  });

  it("フロントマターがなければ、全体を本文として返す", () => {
    expect(splitColumnFrontmatter("本文だけ")).toEqual({
      fields: {},
      body: "本文だけ",
    });
  });
});

describe("stripAuthorNotes", () => {
  it("作り手向けメモから下と、直前の区切り線を取りのぞく", () => {
    const result = stripAuthorNotes(
      "本文です。\n\n---\n\n## 作り手向けメモ（記事には載せません）\n\n- 覚え書き"
    );

    expect(result).toBe("本文です。");
  });

  it("区切り線がなくても、メモから下を取りのぞく", () => {
    expect(
      stripAuthorNotes("本文です。\n\n### 作り手向けメモ\n\n覚え書き")
    ).toBe("本文です。");
  });

  it("見出しの前に空白が3つまであっても、メモとして取りのぞく", () => {
    expect(
      stripAuthorNotes("本文です。\n\n   ## 作り手向けメモ\n\n覚え書き")
    ).toBe("本文です。");
  });

  it("本文の途中にある区切り線は残す", () => {
    const markdown = "前半です。\n\n---\n\n後半です。";

    expect(stripAuthorNotes(markdown)).toBe(markdown);
    expect(
      stripAuthorNotes(`${markdown}\n\n---\n\n## 作り手向けメモ\n\n覚え書き`)
    ).toBe(markdown);
  });

  it("メモの直前が見出しの下線（文字のすぐ下の ---）なら、その行は残す", () => {
    expect(
      stripAuthorNotes("最後の見出し\n---\n\n## 作り手向けメモ\n\n覚え書き")
    ).toBe("最後の見出し\n---");
  });
});

describe("stripLeadingTitleAndByline", () => {
  it("先頭の題名と、作者名と日付だけの行を取りのぞく", () => {
    expect(
      stripLeadingTitleAndByline(
        `\n# 題名\n\n${AUTHOR}　2026年11月29日\n\n本文です。`,
        AUTHOR
      )
    ).toBe("本文です。");
  });

  it("作者名で始まる本文の段落は残す", () => {
    const markdown = `${AUTHOR}です。今日は駅前の話を書きます。`;

    expect(stripLeadingTitleAndByline(`# 題名\n\n${markdown}`, AUTHOR)).toBe(
      markdown
    );
  });

  it("題名も署名もなければ、本文をそのまま返す", () => {
    expect(stripLeadingTitleAndByline("本文です。\n\n## 見出し", AUTHOR)).toBe(
      "本文です。\n\n## 見出し"
    );
  });
});

describe("buildColumnDescription", () => {
  it("最初の段落から、記法を外した文をつくる", () => {
    expect(
      buildColumnDescription(
        "## 見出し\n\n駅の南側に、**高いビル**を建てる[計画](https://example.com)があります。\n\n次の段落。"
      )
    ).toBe("駅の南側に、高いビルを建てる計画があります。");
  });

  it("長いときは決めた長さで切り、… をつける", () => {
    const description = buildColumnDescription("あ".repeat(200), 120);

    expect(description).toHaveLength(120);
    expect(description.endsWith("…")).toBe(true);
  });

  it("決めた長さちょうどなら、切らずに返す", () => {
    expect(buildColumnDescription("あ".repeat(120), 120)).toBe(
      "あ".repeat(120)
    );
  });

  it("絵文字を途中で切らない", () => {
    const description = buildColumnDescription("🏙️".repeat(10), 4);

    expect(description.endsWith("…")).toBe(true);
    expect(description.isWellFormed()).toBe(true);
  });

  it("段落がなければ空文字を返す", () => {
    expect(buildColumnDescription("## 見出しだけ")).toBe("");
  });
});

describe("parseColumnSource", () => {
  it("フロントマターと本文から、ページで使う形をつくる", () => {
    const column = parseColumnSource("ekimae-keikaku", SOURCE);

    expect(column).toMatchObject({
      slug: "ekimae-keikaku",
      title: "駅前の計画、いまどうなってる？",
      author: AUTHOR,
      created: "2026-11-29",
      updated: "2026-12-03",
      description:
        "駅の南側に、高いビルを建てる計画があります。くわしくは委員会の記事にまとめました。",
      billIds: ["5877295e-96f6-44fa-a39e-ba1b150a05e5"],
    });
  });

  it("本文に、題名・署名の行・作り手向けメモを入れない", () => {
    const { body } = parseColumnSource("ekimae-keikaku", SOURCE);

    expect(body.startsWith("駅の南側に、")).toBe(true);
    expect(body.endsWith("- 計画は、まだ決まっていません。")).toBe(true);
    expect(body).not.toContain("作り手向けメモ");
    expect(body).not.toContain("題名の別案");
    expect(body).not.toContain("2026年11月29日");
  });

  it("フロントマターの description があれば、そちらを使う", () => {
    const column = parseColumnSource(
      "with-description",
      `---\ntitle: 題名\nauthor: ${AUTHOR}\ncreated: 2026-11-29\nupdated: 2026-11-29\ndescription: 一覧に出す説明です。\n---\n\n本文の最初の段落。`
    );

    expect(column.description).toBe("一覧に出す説明です。");
  });

  it("必要な項目が欠けていたら、どの項目かを添えてエラーにする", () => {
    expect(() =>
      parseColumnSource(
        "broken",
        "---\ntitle: 題名\ncreated: 2026/11/29\nupdated: 2026-11-29\n---\n本文"
      )
    ).toThrowError(/broken.*author.*created|broken.*created.*author/u);
  });

  it("実在しない日付は、エラーにする", () => {
    expect(() =>
      parseColumnSource(
        "broken-date",
        `---\ntitle: 題名\nauthor: ${AUTHOR}\ncreated: 2026-11-29\nupdated: 2026-13-45\n---\n本文`
      )
    ).toThrowError(/broken-date.*updated/u);
    expect(() =>
      parseColumnSource(
        "broken-date",
        `---\ntitle: 題名\nauthor: ${AUTHOR}\ncreated: 2026-02-30\nupdated: 2026-03-01\n---\n本文`
      )
    ).toThrowError(/broken-date.*created/u);
  });
});
