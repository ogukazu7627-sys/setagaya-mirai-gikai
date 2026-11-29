import type { Element, ElementContent, Root, RootContent } from "hast";
import { visit } from "unist-util-visit";
import { rehypeExternalLinks } from "@/lib/markdown/rehype-external-links";
import { routes } from "@/lib/routes";
import type { BlockOf, ColumnBlock, ColumnCard } from "../types";
import {
  applyColumnBillLinks,
  collectColumnBillIds,
  isExternalPageUrl,
  parseColumnBillLink,
  parseColumnMarkdown,
} from "./column-bill-links";

export type ColumnVoice = Omit<BlockOf<"voice">, "type">;

/** 表示する順に並べた部品。リンクの出し分けと見出しの番号づけを済ませてある */
export type ColumnDocumentBlock =
  | { type: "markdown"; tree: Root }
  | { type: "voices"; voices: ColumnVoice[] }
  | Exclude<ColumnBlock, { type: "markdown" | "voice" | "summary" }>;

export interface ColumnTocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface ColumnDocument {
  /** 「いまの状況」の箱。本文より前（作者の欄のすぐ下）に出す */
  summary: BlockOf<"summary"> | null;
  toc: ColumnTocEntry[];
  blocks: ColumnDocumentBlock[];
}

/** かぎかっこで始まる小見出しは、届いた声を言い換えたものとして、ふきだしで出す */
const QUOTE_HEADING_PATTERN = /^[「『]/u;

function getTextContent(node: RootContent | ElementContent): string {
  if (node.type === "text") {
    return node.value;
  }
  return node.type === "element"
    ? node.children.map(getTextContent).join("")
    : "";
}

function getTocLevel(node: Element): 2 | 3 | null {
  if (node.tagName === "h2") {
    return 2;
  }
  return node.tagName === "h3" ? 3 : null;
}

/**
 * カードを出し分ける。サイト内の記事へのカードは、公開されているものだけを残して
 * リンクをサイト内リンクにする。
 */
function keepPublishedCards(
  cards: readonly ColumnCard[],
  publishedBillIds: ReadonlySet<string>
): ColumnCard[] {
  return cards.flatMap((card) => {
    const billLink = parseColumnBillLink(card.href);
    if (!billLink) {
      // サイトの外のページへのカードは、公開の確認をせずにそのまま出す。
      // 記事でも外のページでもないリンクは、念のため出さない
      return isExternalPageUrl(card.href) ? [card] : [];
    }
    if (!publishedBillIds.has(billLink.billId)) {
      return [];
    }
    return [
      {
        ...card,
        href: `${routes.billDetail(billLink.billId)}${billLink.suffix}`,
      },
    ];
  });
}

/** その部品が、画面に中身を出すか（末尾の見出しを残すかの判断に使う） */
function hasVisibleContent(
  block: ColumnBlock | undefined,
  publishedBillIds: ReadonlySet<string>
): boolean {
  switch (block?.type) {
    case undefined:
    case "summary":
    case "end":
      return false;
    case "cards":
      return keepPublishedCards(block.cards, publishedBillIds).length > 0;
    case "index":
      return block.groups.some(
        (group) => keepPublishedCards(group.items, publishedBillIds).length > 0
      );
    default:
      return true;
  }
}

/**
 * 読みものの本文（部品の並び）を、表示する形に組み立てる。
 *
 * - サイト内の記事へのリンクとカードを、公開されているかで出し分ける
 * - 見出し（h2・h3）に番号の id を振り、目次をつくる
 * - かぎかっこで始まる h3 に、ふきだしの印をつける
 * - 続けて書いた「声」を1つにまとめる（横に並べて出す）
 */
export function buildColumnDocument(
  blocks: readonly ColumnBlock[],
  publishedBillIds: ReadonlySet<string>
): ColumnDocument {
  const document: ColumnDocument = { summary: null, toc: [], blocks: [] };

  for (const [index, block] of blocks.entries()) {
    switch (block.type) {
      case "summary":
        document.summary ??= block;
        break;
      case "markdown": {
        const tree = parseColumnMarkdown(block.markdown);
        // 要点の箱は別の場所へ出すので、その次の部品を「すぐ後ろ」と見る
        const following = blocks
          .slice(index + 1)
          .find((next) => next.type !== "summary");
        applyColumnBillLinks(tree, publishedBillIds, {
          hasFollowingContent: hasVisibleContent(following, publishedBillIds),
        });
        rehypeExternalLinks()(tree);
        visit(tree, "element", (node) => {
          const level = getTocLevel(node);
          if (level === null) {
            return;
          }
          const id = `sec-${document.toc.length + 1}`;
          const text = getTextContent(node);
          node.properties.id = id;
          if (level === 3 && QUOTE_HEADING_PATTERN.test(text)) {
            node.properties.dataQuoteHeading = "true";
          }
          document.toc.push({ id, text, level });
        });
        if (tree.children.length > 0) {
          document.blocks.push({ type: "markdown", tree });
        }
        break;
      }
      case "voice": {
        const { type: _type, ...voice } = block;
        const last = document.blocks.at(-1);
        if (last?.type === "voices") {
          last.voices.push(voice);
        } else {
          document.blocks.push({ type: "voices", voices: [voice] });
        }
        break;
      }
      case "cards": {
        const cards = keepPublishedCards(block.cards, publishedBillIds);
        if (cards.length > 0) {
          document.blocks.push({ ...block, cards });
        }
        break;
      }
      case "index": {
        const groups = block.groups
          .map((group) => ({
            ...group,
            items: keepPublishedCards(group.items, publishedBillIds),
          }))
          .filter((group) => group.items.length > 0);
        if (groups.length > 0) {
          document.blocks.push({ ...block, groups });
        }
        break;
      }
      default:
        document.blocks.push(block);
    }
  }

  return document;
}

/**
 * 部品の並びから、リンクしているサイト内記事の ID を重複なく集める。
 */
export function collectBlockBillIds(blocks: readonly ColumnBlock[]): string[] {
  const billIds = new Set<string>();
  const addCards = (cards: readonly ColumnCard[]) => {
    for (const card of cards) {
      const billLink = parseColumnBillLink(card.href);
      if (billLink) {
        billIds.add(billLink.billId);
      }
    }
  };

  for (const block of blocks) {
    if (block.type === "markdown") {
      for (const billId of collectColumnBillIds(block.markdown)) {
        billIds.add(billId);
      }
    } else if (block.type === "cards") {
      addCards(block.cards);
    } else if (block.type === "index") {
      for (const group of block.groups) {
        addCards(group.items);
      }
    }
  }
  return [...billIds];
}

/**
 * 読む文字の数を数える（読むのにかかる時間の目安に使う）。
 * ほかの記事への案内（カードと一覧）は、読み通すものではないので数えない。
 */
export function countColumnCharacters(blocks: readonly ColumnBlock[]): number {
  const texts = blocks.flatMap((block): string[] => {
    switch (block.type) {
      case "markdown":
        return parseColumnMarkdown(block.markdown).children.map(getTextContent);
      case "summary":
        return [
          block.title,
          ...block.items.flatMap((item) => [item.lead, item.note]),
        ];
      case "scenes":
      case "photo":
        return [block.caption];
      case "voice":
        return [block.quote, block.source, block.note];
      case "bars":
        return [
          block.title,
          block.lead,
          block.note,
          ...block.bars.flatMap((bar) => [bar.value, bar.label]),
        ];
      case "roles":
        return [
          block.title,
          block.routesTitle,
          ...[...block.roles, ...block.routes].flatMap((row) => [
            row.name,
            row.description,
          ]),
        ];
      case "ratio":
        return [
          block.title,
          block.figure,
          block.unit,
          block.statement,
          block.note,
        ];
      case "targets":
        return [block.title, block.lead, ...block.targets];
      case "steps":
        return [
          block.title,
          ...block.steps.flatMap((step) => [step.time, step.text, step.tag]),
        ];
      case "closing":
        return [block.text];
      default:
        return [];
    }
  });
  return texts.join("").replace(/\s/gu, "").length;
}
