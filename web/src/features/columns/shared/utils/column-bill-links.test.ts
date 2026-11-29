import rehypeStringify from "rehype-stringify";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import {
  applyColumnBillLinks,
  collectColumnBillIds,
  isExternalPageUrl,
  parseColumnBillLink,
  parseColumnMarkdown,
} from "./column-bill-links";

const PUBLISHED_ID = "1b5cfec5-cab2-4eb1-b826-4020eb0acff7";
const DRAFT_ID = "5877295e-96f6-44fa-a39e-ba1b150a05e5";
const OTHER_DRAFT_ID = "e7e04a22-74dc-412c-bd29-d0ac575a8459";
const SITE = "https://civictech-setagaya.org";

function render(markdown: string, publishedBillIds: string[]): string {
  const tree = parseColumnMarkdown(markdown);
  applyColumnBillLinks(tree, new Set(publishedBillIds));
  return unified().use(rehypeStringify).stringify(tree);
}

describe("parseColumnBillLink", () => {
  it("公開ページの形とサイト内パスの両方から ID を取りだす", () => {
    expect(parseColumnBillLink(`${SITE}/bills/${PUBLISHED_ID}`)).toEqual({
      billId: PUBLISHED_ID,
      suffix: "",
    });
    expect(parseColumnBillLink(`/bills/${PUBLISHED_ID}/`)).toEqual({
      billId: PUBLISHED_ID,
      suffix: "",
    });
  });

  it("ID より後ろの ?〜 と #〜 を残す", () => {
    expect(
      parseColumnBillLink(`${SITE}/bills/${PUBLISHED_ID}#councilor-opinion-2`)
    ).toEqual({ billId: PUBLISHED_ID, suffix: "#councilor-opinion-2" });
    expect(parseColumnBillLink(`/bills/${PUBLISHED_ID}?from=x`)).toEqual({
      billId: PUBLISHED_ID,
      suffix: "?from=x",
    });
  });

  it("大文字の ID は小文字にそろえる", () => {
    expect(
      parseColumnBillLink(`/bills/${PUBLISHED_ID.toUpperCase()}`)?.billId
    ).toBe(PUBLISHED_ID);
  });

  it("記事ページでないリンクは対象にしない", () => {
    expect(parseColumnBillLink(`${SITE}/bills`)).toBeNull();
    expect(parseColumnBillLink(`${SITE}/bills/not-a-uuid`)).toBeNull();
    // 36文字でも UUID の形でなければ対象にしない
    expect(
      parseColumnBillLink(`${SITE}/bills/00000000-0000-0000-0000-000000000000`)
    ).toBeNull();
    expect(
      parseColumnBillLink(`${SITE}/bills/${PUBLISHED_ID}/interview`)
    ).toBeNull();
    expect(
      parseColumnBillLink(`https://example.com/bills/${PUBLISHED_ID}`)
    ).toBeNull();
    expect(
      parseColumnBillLink("https://www.city.setagaya.lg.jp/02008/3676.html")
    ).toBeNull();
  });
});

describe("isExternalPageUrl", () => {
  it("https で始まる、このサイトではないページを通す", () => {
    expect(isExternalPageUrl("https://moshimo.civictech-setagaya.org/")).toBe(
      true
    );
    expect(
      isExternalPageUrl("https://www.city.setagaya.lg.jp/02008/3676.html")
    ).toBe(true);
  });

  it("このサイトのページ・https でないもの・URL でないものは通さない", () => {
    expect(isExternalPageUrl(`${SITE}/learn`)).toBe(false);
    expect(isExternalPageUrl(`${SITE}/bills/${PUBLISHED_ID}`)).toBe(false);
    expect(isExternalPageUrl("http://example.com/")).toBe(false);
    expect(isExternalPageUrl("/bills")).toBe(false);
    expect(isExternalPageUrl("https://")).toBe(false);
    expect(isExternalPageUrl("javascript:alert(1)")).toBe(false);
  });

  it("このサイトの別の書き方（大文字・www・末尾のドット・ポートつき）は、外と見なさない", () => {
    expect(isExternalPageUrl("https://CivicTech-Setagaya.org/learn")).toBe(
      false
    );
    expect(
      isExternalPageUrl(
        `https://www.civictech-setagaya.org/bills/${PUBLISHED_ID}`
      )
    ).toBe(false);
    expect(
      isExternalPageUrl(`https://civictech-setagaya.org./bills/${PUBLISHED_ID}`)
    ).toBe(false);
    expect(isExternalPageUrl("https://civictech-setagaya.org:8443/")).toBe(
      false
    );
  });

  it("利用者名つきの URL は、行き先がどこでも通さない", () => {
    expect(
      isExternalPageUrl("https://civictech-setagaya.org@evil.example/")
    ).toBe(false);
    expect(isExternalPageUrl("https://name:pass@example.com/")).toBe(false);
  });
});

describe("collectColumnBillIds", () => {
  it("本文と箇条書きから、出てきた順に重複なく集める", () => {
    const markdown = `[一つ目](${SITE}/bills/${DRAFT_ID})と[二つ目](${SITE}/bills/${PUBLISHED_ID})。

- [もう一度](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）
- [区のページ](https://www.city.setagaya.lg.jp/02008/3676.html)`;

    expect(collectColumnBillIds(markdown)).toEqual([DRAFT_ID, PUBLISHED_ID]);
  });

  it("リンクがなければ空の配列を返す", () => {
    expect(collectColumnBillIds("リンクのない本文。")).toEqual([]);
  });
});

describe("applyColumnBillLinks", () => {
  it("公開されている記事へのリンクを、サイト内リンクにする", () => {
    const html = render(
      `くわしくは[陳情の記事](${SITE}/bills/${PUBLISHED_ID})に書きました。`,
      [PUBLISHED_ID]
    );

    expect(html).toBe(
      `<p>くわしくは<a href="/bills/${PUBLISHED_ID}">陳情の記事</a>に書きました。</p>`
    );
  });

  it("サイト内リンクにするとき、ID より後ろの #〜 を残す", () => {
    const html = render(
      `[議員の発言](${SITE}/bills/${PUBLISHED_ID}#councilor-opinion-2)`,
      [PUBLISHED_ID]
    );

    expect(html).toBe(
      `<p><a href="/bills/${PUBLISHED_ID}#councilor-opinion-2">議員の発言</a></p>`
    );
  });

  it("公開されていない記事へのリンクは、文字だけを残す", () => {
    const html = render(
      `議員は[高さを**考え直す**よう求め](${SITE}/bills/${DRAFT_ID})、区は答えました。`,
      [PUBLISHED_ID]
    );

    expect(html).toBe(
      "<p>議員は高さを<strong>考え直す</strong>よう求め、区は答えました。</p>"
    );
  });

  it("サイトの外へのリンクは変えない", () => {
    const html = render(
      "[区の審議会のページ](https://www.city.setagaya.lg.jp/02008/3676.html)で読めます。",
      []
    );

    expect(html).toContain(
      '<a href="https://www.city.setagaya.lg.jp/02008/3676.html">区の審議会のページ</a>'
    );
  });

  it("公開されていない記事で始まる箇条書きの行を、行ごと出さない", () => {
    const html = render(
      `### 高さ

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）
- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})（2026年7月の陳情の審査）
- [意見はどう届く？](${SITE}/bills/${OTHER_DRAFT_ID})（2026年9月の委員会）`,
      [PUBLISHED_ID]
    );

    expect(html).not.toContain("なぜ高さ140m？");
    expect(html).not.toContain("2025年6月の委員会");
    expect(html).not.toContain("意見はどう届く？");
    expect(html).toContain("<h3>高さ</h3>");
    expect(html).toContain(
      `<li><a href="/bills/${PUBLISHED_ID}">地権者の願いは？</a>（2026年7月の陳情の審査）</li>`
    );
  });

  it("行間をあけた箇条書きでも、同じように行ごと出さない", () => {
    const html = render(
      `- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})（2026年7月の陳情の審査）`,
      [PUBLISHED_ID]
    );

    expect(html).not.toContain("なぜ高さ140m？");
    expect(html).toContain("地権者の願いは？");
  });

  it("行がすべて消えた箇条書きは、見出しごと出さない", () => {
    const html = render(
      `31本を、知りたいこと別に並べました。

### 高さ

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})（2026年7月の陳情の審査）

### はじまり

- [街づくり構想](${SITE}/bills/${DRAFT_ID})（2014年7月の委員会）

### 区の土地と施設

- [区の土地](${SITE}/bills/${OTHER_DRAFT_ID})（2025年11月）`,
      [PUBLISHED_ID]
    );

    expect(html).toContain("<h3>高さ</h3>");
    expect(html).not.toContain("はじまり");
    expect(html).not.toContain("区の土地と施設");
    expect(html.match(/<ul>/gu)).toHaveLength(1);
  });

  it("小見出しがすべて消えて空になった見出しは、さかのぼって出さない", () => {
    const html = render(
      `本文です。

## 関連する記事

### 高さ

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})

### はじまり

- [街づくり構想](${SITE}/bills/${OTHER_DRAFT_ID})

## 次の節目

次の節目の話です。`,
      []
    );

    expect(html).not.toContain("関連する記事");
    expect(html).not.toContain("高さ");
    expect(html).not.toContain("はじまり");
    expect(html).toContain("<p>本文です。</p>");
    expect(html).toContain("<h2>次の節目</h2>");
    expect(html).toContain("次の節目の話です。");
  });

  it("箇条書きが消えても、下に小見出しが続く見出しは出す", () => {
    const html = render(
      `## 続きを読む

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）

### 高さ

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})`,
      [PUBLISHED_ID]
    );

    expect(html).toContain("<h2>続きを読む</h2>");
    expect(html).toContain("<h3>高さ</h3>");
    expect(html).not.toContain("なぜ高さ140m？");
  });

  it("箇条書きが消えても、ほかの中身が残る見出しは出す", () => {
    const html = render(
      `## 続きを読む

迷ったら、ここからどうぞ。

- [なぜ高さ140m？](${SITE}/bills/${DRAFT_ID})（2025年6月の委員会）

### 高さ

- [地権者の願いは？](${SITE}/bills/${PUBLISHED_ID})`,
      [PUBLISHED_ID]
    );

    expect(html).toContain("<h2>続きを読む</h2>");
    expect(html).toContain("迷ったら、ここからどうぞ。");
    expect(html).not.toContain("なぜ高さ140m？");
  });

  it("リンクで始まらない行は、リンクを外して行を残す", () => {
    const html = render(
      `- 区の説明は[この記事](${SITE}/bills/${DRAFT_ID})にあります。
- **計画は、まだ決まっていません。**`,
      []
    );

    expect(html).toContain("<li>区の説明はこの記事にあります。</li>");
    expect(html).toContain("計画は、まだ決まっていません。");
  });

  it("本文に書いた HTML のタグは出さない", () => {
    const html = render(
      `<script>alert(1)</script>\n\n[危ないリンク](javascript:alert(1))`,
      []
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("javascript:");
  });
});
