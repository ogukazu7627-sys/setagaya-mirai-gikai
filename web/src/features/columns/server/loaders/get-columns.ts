import "server-only";

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import type { Column } from "../../shared/types";
import { parseColumnSource } from "../../shared/utils/parse-column-source";

/**
 * 記事にするファイル名。英小文字・数字・ハイフンだけの名前がそのまま slug になる。
 * README.md のような大文字まじりのファイルは記事として扱わない。
 */
const COLUMN_FILE_PATTERN = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/u;

/**
 * 読みものの Markdown を置くフォルダ。
 * 実行時にも読むので、next.config.ts の outputFileTracingIncludes に同じ場所を書いている。
 */
function resolveColumnContentDirectory(): string {
  return path.join(process.cwd(), "src/features/columns/content");
}

/**
 * フォルダの中の読みものを、新しい順に返す。
 */
export function readColumnsFromDirectory(directory: string): Column[] {
  return fs
    .readdirSync(directory)
    .flatMap((fileName) => {
      const match = fileName.match(COLUMN_FILE_PATTERN);
      if (!match) {
        return [];
      }
      const source = fs.readFileSync(path.join(directory, fileName), "utf-8");
      return [parseColumnSource(match[1], source)];
    })
    .sort(
      (a, b) =>
        b.created.localeCompare(a.created) || a.slug.localeCompare(b.slug)
    );
}

export const getColumns = cache((): Column[] =>
  readColumnsFromDirectory(resolveColumnContentDirectory())
);

export function getColumnBySlug(slug: string): Column | null {
  return getColumns().find((column) => column.slug === slug) ?? null;
}
