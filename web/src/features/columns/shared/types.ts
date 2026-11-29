/** 記事の中から別のページへ送るカード1枚 */
export interface ColumnCard {
  /**
   * リンク先。サイト内の記事（/bills/<ID>）か、サイトの外のページ（https://…）。
   * 記事の一覧（index）では、サイト内の記事に限る。
   */
  href: string;
  title: string;
  /** 種類・年月など（例: 委員会の報告・2025年6月） */
  meta: string;
  /** ひとこと案内 */
  teaser: string;
}

/** 本文を上から順に並べた部品。`:::名前` で書いた部品と、ふつうの Markdown に分かれる */
export type ColumnBlock =
  | { type: "markdown"; markdown: string }
  | {
      type: "summary";
      title: string;
      items: Array<{ lead: string; note: string }>;
    }
  | {
      type: "scenes";
      images: Array<{ src: string; alt: string }>;
      caption: string;
    }
  | {
      /** 横長の絵1枚（16:9）と説明文 */
      type: "photo";
      image: { src: string; alt: string };
      caption: string;
    }
  | { type: "voice"; quote: string; source: string; note: string }
  | { type: "cards"; label: string; cards: ColumnCard[] }
  | {
      type: "index";
      label: string;
      groups: Array<{ title: string; items: ColumnCard[] }>;
    }
  | {
      type: "bars";
      title: string;
      lead: string;
      bars: Array<{
        value: string;
        label: string;
        amount: number;
        /** built: 建っているもの / plan: この計画 / alt: くらべるための案 */
        style: "built" | "plan" | "alt";
      }>;
      note: string;
    }
  | {
      type: "roles";
      title: string;
      roles: Array<{ name: string; description: string }>;
      routesTitle: string;
      routes: Array<{ name: string; description: string }>;
    }
  | {
      type: "ratio";
      title: string;
      figure: string;
      unit: string;
      filled: number;
      total: number;
      statement: string;
      note: string;
    }
  | { type: "targets"; title: string; lead: string; targets: string[] }
  | {
      type: "steps";
      title: string;
      steps: Array<{
        /** done: 済んだこと / now: いまの位置 / next: これから */
        kind: "done" | "now" | "next";
        time: string;
        text: string;
        tag: string;
      }>;
    }
  | { type: "closing"; text: string }
  | { type: "end" };

/** 部品の種類から、その部品の型を取りだす */
export type BlockOf<T extends ColumnBlock["type"]> = Extract<
  ColumnBlock,
  { type: T }
>;

/** 記事の見出し画像 */
export interface ColumnEyecatch {
  /** 記事の画像フォルダの中のファイル名 */
  fileName: string;
  alt: string;
  caption: string;
}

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
  eyecatch: ColumnEyecatch | null;
  /** かぎかっこで始まる小見出し（ふきだし）の上に出す札 */
  quoteHeadingLabel: string | null;
  /** 題名・署名の行・作り手向けメモを除いた本文を、部品に分けたもの */
  blocks: readonly ColumnBlock[];
  /** 本文からリンクしているサイト内記事（/bills/<ID>）の ID */
  billIds: readonly string[];
  /** 読むのにかかるおよその分数 */
  readingMinutes: number;
}
