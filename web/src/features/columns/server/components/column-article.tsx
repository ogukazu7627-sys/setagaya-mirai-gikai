import "server-only";

import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { COLUMNS_SECTION_NAME } from "../../shared/constants";
import type { Column } from "../../shared/types";
import { formatColumnDate } from "../../shared/utils/format-column-date";
import { ColumnBody } from "./column-body";

const FOOTER_LINK_CLASS_NAME =
  "group flex min-h-16 items-center gap-4 rounded-lg border border-mirai-border px-4 py-4 font-bold text-mirai-text transition-colors hover:border-primary-accent hover:bg-mirai-surface-gray";

interface ColumnArticleProps {
  column: Column;
  /** いま公開されていて /bills/<ID> を開ける記事の ID */
  publishedBillIds: ReadonlySet<string>;
}

export function ColumnArticle({
  column,
  publishedBillIds,
}: ColumnArticleProps) {
  const isUpdated = column.updated !== column.created;

  return (
    <article className="min-h-dvh bg-white">
      <header className="border-b border-mirai-border bg-mirai-surface">
        <div className="mx-auto max-w-3xl px-4 pt-8 pb-10 sm:px-6 sm:pt-12 sm:pb-16 lg:px-8">
          <Link
            href={routes.columns() as Route}
            className="inline-flex min-h-12 items-center gap-2 text-sm font-bold text-mirai-text transition-colors hover:text-primary-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {COLUMNS_SECTION_NAME}の一覧へ
          </Link>

          <p className="mt-8 text-sm font-bold text-primary-strong">
            {COLUMNS_SECTION_NAME}
          </p>
          <h1 className="mt-4 text-3xl font-bold leading-[44px] text-mirai-text [word-break:auto-phrase] md:text-[40px] md:leading-[60px]">
            {column.title}
          </h1>

          <div className="mt-8 flex flex-col gap-2 border-l-4 border-primary-accent pl-4">
            <p className="font-bold leading-6 text-mirai-text">
              {column.author}
            </p>
            <p className="text-sm leading-6 text-mirai-text-muted">
              <time dateTime={column.created}>
                {formatColumnDate(column.created)}
              </time>
              {isUpdated ? (
                <>
                  <span aria-hidden="true">　</span>
                  <span>
                    更新{" "}
                    <time dateTime={column.updated}>
                      {formatColumnDate(column.updated)}
                    </time>
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <ColumnBody body={column.body} publishedBillIds={publishedBillIds} />

        <footer className="mt-16 border-t border-mirai-border pt-8">
          <p className="text-sm leading-6 text-mirai-text-muted">書いた人</p>
          <p className="mt-2 font-bold leading-6 text-mirai-text">
            {column.author}
          </p>
          <nav
            aria-label={`${COLUMNS_SECTION_NAME}のあとに`}
            className="mt-8 grid gap-4 sm:grid-cols-2"
          >
            <Link
              href={routes.columns() as Route}
              className={FOOTER_LINK_CLASS_NAME}
            >
              <ArrowLeft
                aria-hidden="true"
                className="size-5 shrink-0 text-primary-accent"
              />
              <span className="min-w-0 flex-1">
                {COLUMNS_SECTION_NAME}の一覧へ
              </span>
            </Link>
            <Link
              href={routes.bills() as Route}
              className={FOOTER_LINK_CLASS_NAME}
            >
              <span className="min-w-0 flex-1">議会の記事を探す</span>
              <ArrowRight
                aria-hidden="true"
                className="size-5 shrink-0 text-primary-accent transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </nav>
        </footer>
      </div>
    </article>
  );
}
