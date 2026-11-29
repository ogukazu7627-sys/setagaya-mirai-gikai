/** 画像は記事の画像フォルダに置いたファイル名で書く（フォルダの外を指させない） */
const IMAGE_FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]*\.(?:jpe?g|png|webp)$/u;

/** 見出し画像の元の大きさ（共有したときのカードと同じ 1200×630） */
export const COLUMN_EYECATCH_SIZE = { width: 1200, height: 630 } as const;

export function isColumnImageFileName(fileName: string): boolean {
  return IMAGE_FILE_NAME_PATTERN.test(fileName);
}

/**
 * 記事の画像の置き場所（web/public/images/columns/<slug>/）にあるファイルのパス。
 */
export function getColumnImageSrc(slug: string, fileName: string): string {
  return `/images/columns/${slug}/${fileName}`;
}

/**
 * 記事を共有するためのリンク（X と LINE）。
 */
export function buildColumnShareLinks(
  title: string,
  url: string
): { x: string; line: string } {
  return {
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
    line: `https://line.me/R/msg/text/?${encodeURIComponent(`${title} ${url}`)}`,
  };
}
