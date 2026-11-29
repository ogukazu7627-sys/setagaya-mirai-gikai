import "server-only";

import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { ColumnCopyLinkButton } from "../../client/components/column-copy-link-button";
import { COLUMNS_SECTION_NAME } from "../../shared/constants";
import type { Column } from "../../shared/types";
import {
  buildColumnDocument,
  type ColumnDocumentBlock,
} from "../../shared/utils/build-column-document";
import {
  buildColumnShareLinks,
  COLUMN_EYECATCH_SIZE,
  getColumnImageSrc,
} from "../../shared/utils/column-links";
import { ColumnAuthorCard, ColumnByline } from "./column-author";
import {
  ColumnCards,
  ColumnClosing,
  ColumnIndex,
  ColumnPhoto,
  ColumnScenes,
  ColumnSummary,
  ColumnVoices,
} from "./column-blocks";
import {
  ColumnBarsFigure,
  ColumnRatioFigure,
  ColumnRolesFigure,
  ColumnStepsFigure,
  ColumnTargetsFigure,
} from "./column-figures";
import { ColumnMarkdown } from "./column-markdown";
import { ColumnToc } from "./column-toc";

/** Markdown で書いた部分（本文の枠の直下に並ぶ要素）の見た目 */
const BODY_CLASS_NAME = [
  "[&>p]:my-8 [&>p]:text-lg [&>p]:leading-9 [&>p]:[text-wrap:pretty]",
  "[&>h2]:mt-[72px] [&>h2]:text-2xl [&>h2]:leading-9 [&>h2]:font-extrabold",
  "[&>h2]:tracking-[0.02em] [&>h2]:[word-break:auto-phrase]",
  "md:[&>h2]:text-[28px] md:[&>h2]:leading-10 [&>h2+p]:mt-6",
  "[&>h3]:mt-14 [&>h3]:text-xl [&>h3]:leading-8 [&>h3]:font-bold",
  "[&>h3]:[word-break:auto-phrase] [&>h3+p]:mt-4",
  "[&>ul]:my-8 [&>ul]:list-disc [&>ul]:pl-6",
  "[&>ol]:my-8 [&>ol]:list-decimal [&>ol]:pl-6",
  "[&>ul>li]:text-lg [&>ul>li]:leading-9 [&>ol>li]:text-lg [&>ol>li]:leading-9",
  "[&>blockquote]:my-8 [&>blockquote]:rounded-lg [&>blockquote]:bg-mirai-surface-gray",
  "[&>blockquote]:p-6 [&>blockquote]:leading-8",
  "[&>hr]:my-12 [&>hr]:border-mirai-border-soft",
  // 絵を2枚続けたときは間を詰め、絵のすぐ下に置いた記事カードは少し離す（見本どおり 16px）
  "[&>[data-column-photo]+[data-column-photo]]:mt-4",
  "[&>[data-column-photo]+[data-column-cards]>a:first-child]:mt-4",
].join(" ");

const SHARE_LINK_CLASS_NAME =
  "inline-flex min-h-12 items-center rounded-full border border-mirai-border px-5 text-sm font-bold text-mirai-text transition-colors hover:border-primary-accent hover:bg-mirai-sky-soft";

interface ColumnArticleProps {
  column: Column;
  /** いま公開されていて /bills/<ID> を開ける記事の ID */
  publishedBillIds: ReadonlySet<string>;
  /** 共有に使う、この記事の絶対 URL */
  shareUrl: string;
}

/** 記事の終わり：共有と「書いた人」 */
function ColumnArticleEnd({
  column,
  shareUrl,
}: Pick<ColumnArticleProps, "column" | "shareUrl">) {
  const shareLinks = buildColumnShareLinks(column.title, shareUrl);

  return (
    <footer>
      <div className="mt-12 flex flex-wrap gap-2">
        <a
          href={shareLinks.x}
          target="_blank"
          rel="noopener noreferrer"
          className={SHARE_LINK_CLASS_NAME}
        >
          X で共有
        </a>
        <a
          href={shareLinks.line}
          target="_blank"
          rel="noopener noreferrer"
          className={SHARE_LINK_CLASS_NAME}
        >
          LINE で送る
        </a>
        <ColumnCopyLinkButton
          url={shareUrl}
          className="h-12 border-mirai-border px-5 shadow-none hover:border-primary-accent hover:bg-mirai-sky-soft"
        />
      </div>
      <ColumnAuthorCard author={column.author} />
    </footer>
  );
}

function ColumnBlockView({
  block,
  column,
  shareUrl,
}: {
  block: ColumnDocumentBlock;
  column: Column;
  shareUrl: string;
}) {
  switch (block.type) {
    case "markdown":
      return (
        <ColumnMarkdown
          tree={block.tree}
          quoteHeadingLabel={column.quoteHeadingLabel}
        />
      );
    case "scenes":
      return <ColumnScenes block={block} slug={column.slug} />;
    case "photo":
      return <ColumnPhoto block={block} slug={column.slug} />;
    case "voices":
      return <ColumnVoices voices={block.voices} />;
    case "cards":
      return <ColumnCards block={block} />;
    case "index":
      return <ColumnIndex block={block} />;
    case "bars":
      return <ColumnBarsFigure block={block} />;
    case "roles":
      return <ColumnRolesFigure block={block} />;
    case "ratio":
      return <ColumnRatioFigure block={block} />;
    case "targets":
      return <ColumnTargetsFigure block={block} />;
    case "steps":
      return <ColumnStepsFigure block={block} />;
    case "closing":
      return <ColumnClosing block={block} />;
    case "end":
      return <ColumnArticleEnd column={column} shareUrl={shareUrl} />;
  }
}

export function ColumnArticle({
  column,
  publishedBillIds,
  shareUrl,
}: ColumnArticleProps) {
  const document = buildColumnDocument(column.blocks, publishedBillIds);
  const hasEndMarker = document.blocks.some((block) => block.type === "end");
  const blocks = document.blocks.map((block, index) => ({
    // 部品は記事の中で並びが変わらないので、種類と順番を合わせた名前を key にする
    key: `${block.type}-${index}`,
    block,
  }));

  return (
    <article className="min-h-dvh bg-white pb-24 text-mirai-text">
      <div className="mx-auto max-w-[688px] px-6">
        <Link
          href={routes.columns() as Route}
          className="mt-2 inline-flex min-h-12 items-center gap-2 text-sm font-bold text-mirai-text transition-colors hover:text-primary-strong"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {COLUMNS_SECTION_NAME}の一覧へ
        </Link>

        <header>
          {column.eyecatch ? (
            <figure className="-mx-6 mt-2 md:mx-0">
              <Image
                src={getColumnImageSrc(column.slug, column.eyecatch.fileName)}
                alt={column.eyecatch.alt}
                width={COLUMN_EYECATCH_SIZE.width}
                height={COLUMN_EYECATCH_SIZE.height}
                sizes="(min-width: 700px) 640px, 100vw"
                priority
                className="aspect-[1200/630] w-full object-cover md:rounded-2xl"
              />
              {column.eyecatch.caption ? (
                <figcaption className="px-6 pt-2 text-xs leading-5 text-mirai-text-muted md:px-0">
                  {column.eyecatch.caption}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          <p className="mt-8 text-sm font-bold text-primary-strong">
            {COLUMNS_SECTION_NAME}
          </p>
          <h1 className="mt-2 text-[28px] leading-[44px] font-extrabold tracking-[0.02em] [word-break:auto-phrase] md:text-[32px] md:leading-[48px]">
            {column.title}
          </h1>
          <ColumnByline column={column} className="mt-6" priority />
        </header>

        {document.summary ? <ColumnSummary block={document.summary} /> : null}
        {document.toc.length > 0 ? <ColumnToc entries={document.toc} /> : null}

        <div className={BODY_CLASS_NAME}>
          {blocks.map(({ key, block }) => (
            <ColumnBlockView
              key={key}
              block={block}
              column={column}
              shareUrl={shareUrl}
            />
          ))}
        </div>

        {hasEndMarker ? null : (
          <ColumnArticleEnd column={column} shareUrl={shareUrl} />
        )}
      </div>
    </article>
  );
}
