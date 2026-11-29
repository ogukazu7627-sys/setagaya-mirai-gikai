import type { SourceDocument } from "./types";

/**
 * 資料のそのページを開くリンク。
 * PDF は、ページ番号を付けて開く（ブラウザの PDF 表示は「#page=N」でそのページへ進む）。
 * 区のページ（PDF でないもの）は、そのまま開く。
 */
export function sourceHref(doc: SourceDocument, page: number) {
  return doc.isPdf ? `${doc.url.split("#")[0]}#page=${page}` : doc.url;
}
