/**
 * 読みもの（作者が自分の名前で書く解説記事）1本分。
 * Markdown ファイルのフロントマターと本文から組み立てる。
 */
export interface Column {
  /** URL に使う名前。ファイル名（拡張子なし）と同じ。 */
  slug: string;
  title: string;
  /** 作者名。フロントマターに書いたとおりに出す。 */
  author: string;
  /** 公開日（YYYY-MM-DD） */
  created: string;
  /** 最終更新日（YYYY-MM-DD） */
  updated: string;
  /** 一覧とメタデータに使う短い説明 */
  description: string;
  /** 題名・署名の行・作り手向けメモを除いた本文（Markdown） */
  body: string;
  /** 本文からリンクしているサイト内記事（/bills/<ID>）の ID */
  billIds: readonly string[];
}
