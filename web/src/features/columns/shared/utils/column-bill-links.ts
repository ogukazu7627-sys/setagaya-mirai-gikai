import type { Element, ElementContent, Root, RootContent } from "hast";
import rehypeSanitize from "rehype-sanitize";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { SKIP, visit } from "unist-util-visit";
import { routes } from "@/lib/routes";
import { isUuid } from "@/lib/utils/uuid";

/**
 * サイト内の記事（/bills/<ID>）へのリンク。
 * 原稿は公開ページの形（https://civictech-setagaya.org/bills/<ID>）で書くので、
 * その形とサイト内パスの両方を受けつける。
 */
const BILL_LINK_PATTERN =
  /^(?:https:\/\/civictech-setagaya\.org)?\/bills\/([0-9a-f-]{36})\/?([?#].*)?$/iu;
const HEADING_TAG_PATTERN = /^h([1-6])$/u;
/** このサイトのホスト。ここへの記事以外のリンクは、カードにはしない */
const SITE_HOST = "civictech-setagaya.org";

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypeSanitize);

export function parseColumnMarkdown(markdown: string): Root {
  return markdownProcessor.runSync(markdownProcessor.parse(markdown));
}

/**
 * リンク先がサイト内の記事なら、その ID と、ID より後ろ（?〜 や #〜）を返す。
 */
export function parseColumnBillLink(
  href: string
): { billId: string; suffix: string } | null {
  const match = href.match(BILL_LINK_PATTERN);
  if (!match || !isUuid(match[1])) {
    return null;
  }
  return { billId: match[1].toLowerCase(), suffix: match[2] ?? "" };
}

/**
 * サイトの外のページ（https で始まり、このサイトではないもの）へのリンクか。
 * このサイトの別の書き方（www. つき、末尾にドット）は、外とは見なさない。
 * 利用者名つきの URL（https://名前@ホスト/）は、行き先を見まちがえやすいので通さない。
 */
export function isExternalPageUrl(href: string): boolean {
  if (!href.startsWith("https://")) {
    return false;
  }
  try {
    const url = new URL(href);
    const host = url.hostname.replace(/\.$/u, "").replace(/^www\./u, "");
    return url.username === "" && url.password === "" && host !== SITE_HOST;
  } catch {
    return false;
  }
}

function getBillLink(node: RootContent | ElementContent | undefined) {
  if (node?.type !== "element" || node.tagName !== "a") {
    return null;
  }
  const href = node.properties?.href;
  return typeof href === "string" ? parseColumnBillLink(href) : null;
}

/**
 * 本文からリンクしているサイト内記事の ID を、出てきた順に重複なく集める。
 */
export function collectColumnBillIds(markdown: string): string[] {
  const billIds = new Set<string>();
  visit(parseColumnMarkdown(markdown), "element", (node) => {
    const billLink = getBillLink(node);
    if (billLink) {
      billIds.add(billLink.billId);
    }
  });
  return [...billIds];
}

function isWhitespace(node: RootContent | ElementContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

function getHeadingLevel(
  node: RootContent | ElementContent | undefined
): number | null {
  if (node?.type !== "element") {
    return null;
  }
  const match = node.tagName.match(HEADING_TAG_PATTERN);
  return match ? Number(match[1]) : null;
}

/** 箇条書きの1行が、公開されていない記事へのリンクで始まっているか */
function startsWithUnpublishedBillLink(
  item: Element,
  publishedBillIds: ReadonlySet<string>
): boolean {
  let first = item.children.find((child) => !isWhitespace(child));
  // 行間をあけた箇条書きでは、中身が段落（p）に包まれている
  if (first?.type === "element" && first.tagName === "p") {
    first = first.children.find((child) => !isWhitespace(child));
  }
  const billLink = getBillLink(first);
  return billLink !== null && !publishedBillIds.has(billLink.billId);
}

/**
 * position のすぐ前にある見出しが、下に何も残っていなければ取りのぞく。
 * 小見出しが消えて上の見出しも空になったら、そこまでさかのぼる。
 * 取りのぞいたあとに、position にあった要素が来る位置を返す。
 */
function removeEmptyHeadingsBefore(
  siblings: Array<RootContent | ElementContent>,
  position: number,
  hasFollowingContent: boolean
): number {
  let nextPosition = position;
  for (;;) {
    let headingIndex = nextPosition - 1;
    while (headingIndex >= 0 && isWhitespace(siblings[headingIndex])) {
      headingIndex--;
    }
    const headingLevel = getHeadingLevel(siblings[headingIndex]);
    if (headingLevel === null) {
      return nextPosition;
    }

    const next = siblings
      .slice(nextPosition)
      .find((child) => !isWhitespace(child));
    const nextLevel = getHeadingLevel(next);
    const hasContent =
      next === undefined
        ? hasFollowingContent
        : nextLevel === null || nextLevel > headingLevel;
    if (hasContent) {
      return nextPosition;
    }

    siblings.splice(headingIndex, 1);
    nextPosition = headingIndex;
  }
}

/**
 * 読みものの本文に、サイト内記事へのリンクの決まりを当てはめる。
 *
 * - 公開されている記事へのリンクは、サイト内リンク（/bills/<ID>）にする
 * - 公開されていない記事へのリンクは、リンクを外して文字だけを残す
 * - 公開されていない記事へのリンクで始まる箇条書きの行は、行ごと出さない
 * - 行がすべて消えた箇条書きと、それで中身がなくなった見出しも出さない
 *
 * 読者を 404 のページへ送らないための処理。
 */
export function applyColumnBillLinks(
  tree: Root,
  publishedBillIds: ReadonlySet<string>,
  options: {
    /** この Markdown のすぐ後ろに、部品などの中身が続くか（続くなら末尾の見出しは空ではない） */
    hasFollowingContent?: boolean;
  } = {}
): void {
  visit(tree, "element", (node, index, parent) => {
    if (node.tagName !== "ul" && node.tagName !== "ol") {
      return;
    }

    node.children = node.children.filter(
      (child) =>
        !(
          child.type === "element" &&
          child.tagName === "li" &&
          startsWithUnpublishedBillLink(child, publishedBillIds)
        )
    );
    const hasItems = node.children.some(
      (child) => child.type === "element" && child.tagName === "li"
    );
    if (hasItems || !parent || index === undefined) {
      return;
    }

    // 行がなくなった箇条書きを取りのぞく
    parent.children.splice(index, 1);
    return [
      SKIP,
      removeEmptyHeadingsBefore(
        parent.children,
        index,
        // 入れ子の箇条書きでは、外の箇条書きが続いているので見出しを消さない
        parent.type === "root" ? (options.hasFollowingContent ?? false) : true
      ),
    ];
  });

  visit(tree, "element", (node, index, parent) => {
    const billLink = getBillLink(node);
    if (!billLink) {
      return;
    }

    if (publishedBillIds.has(billLink.billId)) {
      node.properties.href = `${routes.billDetail(billLink.billId)}${billLink.suffix}`;
      return;
    }

    if (parent && index !== undefined) {
      parent.children.splice(index, 1, ...node.children);
      return [SKIP, index];
    }
  });
}
