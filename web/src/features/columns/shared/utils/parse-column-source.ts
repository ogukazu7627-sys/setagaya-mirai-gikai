import remarkParse from "remark-parse";
import { unified } from "unified";
import { z } from "zod";
import type { Column, ColumnBlock } from "../types";
import {
  collectBlockBillIds,
  countColumnCharacters,
} from "./build-column-document";
import { isColumnImageFileName } from "./column-links";
import { parseColumnBlocks } from "./parse-column-blocks";

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/u;
const FRONTMATTER_FIELD_PATTERN = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/u;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
// 行頭の空白3つまでは見出しとして読まれるので、それも対象にする
const AUTHOR_NOTES_HEADING_PATTERN = /^ {0,3}#{1,6}[ \t]+作り手向けメモ/u;
const THEMATIC_BREAK_PATTERN = /^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/u;
const LEADING_TITLE_PATTERN = /^#[ \t]+\S/u;
/** 署名の行で、作者名のあとに続いてよいもの（空白と日付だけ） */
const BYLINE_REST_PATTERN = /^[\s　]*(?:\d{4}年\d{1,2}月\d{1,2}日)?[\s　]*$/u;
const DESCRIPTION_MAX_LENGTH = 120;
/** 読むのにかかる時間の目安。1分に読む文字の数 */
const CHARACTERS_PER_MINUTE = 500;

/** YYYY-MM-DD の形で、実在する日付か（2026-13-45 のような値をはじく） */
function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const dateSchema = z.string().refine(isRealDate);

const frontmatterSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  created: dateSchema,
  updated: dateSchema,
  description: z.string().min(1).optional(),
  eyecatch: z.string().refine(isColumnImageFileName).optional(),
  eyecatchAlt: z.string().min(1).optional(),
  eyecatchCaption: z.string().min(1).optional(),
  quoteHeadingLabel: z.string().min(1).optional(),
});

function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (typeof parsed === "string") {
        return parsed;
      }
    } catch {
      // JSON として読めない引用は、外側の引用符だけを外す
    }
    return value.slice(1, -1);
  }
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  return value;
}

/**
 * フロントマターを本文から切り分け、`key: value` の1行だけを読む。
 * tags や related のようなリストは読みとばす（サイトでは使わない）。
 */
export function splitColumnFrontmatter(source: string): {
  fields: Record<string, string>;
  body: string;
} {
  const match = source.match(FRONTMATTER_PATTERN);
  if (!match) {
    return { fields: {}, body: source };
  }

  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/u)) {
    const field = line.match(FRONTMATTER_FIELD_PATTERN);
    if (!field) {
      continue;
    }
    const value = unquote(field[2].trim());
    if (value) {
      fields[field[1]] = value;
    }
  }

  return { fields, body: source.slice(match[0].length) };
}

/**
 * 「## 作り手向けメモ」から下と、その直前の区切り線を取りのぞく。
 * 原稿をそのまま置いても、書き手の覚え書きが公開されないようにする。
 */
export function stripAuthorNotes(markdown: string): string {
  const lines = markdown.split(/\r?\n/u);
  const notesStart = lines.findIndex((line) =>
    AUTHOR_NOTES_HEADING_PATTERN.test(line)
  );
  if (notesStart === -1) {
    return markdown;
  }

  let end = notesStart;
  while (end > 0 && lines[end - 1].trim() === "") {
    end--;
  }
  // 直前が空行の区切り線だけを外す（文字のすぐ下の --- は見出しの記法）
  const isStandaloneBreak =
    end > 0 &&
    THEMATIC_BREAK_PATTERN.test(lines[end - 1]) &&
    (end === 1 || lines[end - 2].trim() === "");
  if (isStandaloneBreak) {
    end--;
  }

  return lines.slice(0, end).join("\n").trimEnd();
}

/**
 * 本文の先頭にある題名（H1）と署名の行を取りのぞく。
 * どちらもページの上部にフロントマターから出すので、二重に出さない。
 */
export function stripLeadingTitleAndByline(
  markdown: string,
  author: string
): string {
  const lines = markdown.split(/\r?\n/u);
  const skipBlankLines = (from: number) => {
    let index = from;
    while (index < lines.length && lines[index].trim() === "") {
      index++;
    }
    return index;
  };

  let index = skipBlankLines(0);
  if (LEADING_TITLE_PATTERN.test(lines[index] ?? "")) {
    index = skipBlankLines(index + 1);
  }

  const candidate = (lines[index] ?? "").trim();
  if (
    candidate.startsWith(author) &&
    BYLINE_REST_PATTERN.test(candidate.slice(author.length))
  ) {
    index = skipBlankLines(index + 1);
  }

  return lines.slice(index).join("\n");
}

type MarkdownNode = { type: string; value?: string; children?: MarkdownNode[] };

function toPlainText(node: MarkdownNode): string {
  if (typeof node.value === "string") {
    return node.value;
  }
  return (node.children ?? []).map(toPlainText).join("");
}

/**
 * 本文の最初の段落から、一覧とメタデータ用の説明をつくる。
 */
export function buildColumnDescription(
  body: string,
  maxLength = DESCRIPTION_MAX_LENGTH
): string {
  const tree = unified().use(remarkParse).parse(body);
  const firstParagraph = tree.children.find(
    (node) => node.type === "paragraph"
  );
  if (!firstParagraph) {
    return "";
  }

  const text = toPlainText(firstParagraph).replace(/\s+/gu, " ").trim();
  // 絵文字などを途中で切らないよう、文字（コードポイント）の単位で数える
  const characters = Array.from(text);
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength - 1).join("")}…`
    : text;
}

/**
 * 読む文字の数から、読むのにかかるおよその分数を出す（1分に満たなくても1分）。
 */
export function estimateReadingMinutes(characterCount: number): number {
  return Math.max(1, Math.round(characterCount / CHARACTERS_PER_MINUTE));
}

/** 部品をとばして、最初に出てくる段落から説明をつくる */
function describeBlocks(blocks: readonly ColumnBlock[]): string {
  for (const block of blocks) {
    const description =
      block.type === "markdown" ? buildColumnDescription(block.markdown) : "";
    if (description) {
      return description;
    }
  }
  return "";
}

function parseBlocksOf(slug: string, body: string): ColumnBlock[] {
  try {
    return parseColumnBlocks(body);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`読みもの「${slug}」の本文を読めません: ${reason}`);
  }
}

/**
 * 読みものの Markdown ファイル1本を、ページで使う形に直す。
 * フロントマターに必要な項目がなければエラーにする（ビルドとテストで気づける）。
 */
export function parseColumnSource(slug: string, source: string): Column {
  const { fields, body: rawBody } = splitColumnFrontmatter(source);
  const frontmatter = frontmatterSchema.safeParse(fields);
  if (!frontmatter.success) {
    const invalidKeys = frontmatter.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");
    throw new Error(
      `読みもの「${slug}」のフロントマターを読めません: ${invalidKeys}`
    );
  }

  const { title, author, created, updated, description } = frontmatter.data;
  const { eyecatch, eyecatchAlt, eyecatchCaption } = frontmatter.data;
  if (eyecatch && !eyecatchAlt) {
    throw new Error(
      `読みもの「${slug}」のフロントマターを読めません: eyecatchAlt（見出し画像の説明）`
    );
  }

  const body = stripLeadingTitleAndByline(
    stripAuthorNotes(rawBody),
    author
  ).trim();
  const blocks = parseBlocksOf(slug, body);

  return {
    slug,
    title,
    author,
    created,
    updated,
    description: description ?? describeBlocks(blocks),
    eyecatch:
      eyecatch && eyecatchAlt
        ? {
            fileName: eyecatch,
            alt: eyecatchAlt,
            caption: eyecatchCaption ?? "",
          }
        : null,
    quoteHeadingLabel: frontmatter.data.quoteHeadingLabel ?? null,
    blocks,
    billIds: collectBlockBillIds(blocks),
    readingMinutes: estimateReadingMinutes(countColumnCharacters(blocks)),
  };
}
