import "server-only";

import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { routes } from "@/lib/routes";
import {
  COLUMNS_SECTION_DESCRIPTION,
  COLUMNS_SECTION_NAME,
} from "../../shared/constants";
import type { Column } from "../../shared/types";
import { formatColumnDate } from "../../shared/utils/format-column-date";

interface ColumnsPageProps {
  columns: readonly Column[];
}

export function ColumnsPage({ columns }: ColumnsPageProps) {
  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <p className="text-sm font-bold text-primary-strong">
          世田谷区議会を、じっくり読む
        </p>
        <h1 className="mt-4 text-4xl font-bold leading-[48px] text-mirai-text md:text-5xl md:leading-[64px]">
          {COLUMNS_SECTION_NAME}
        </h1>
        <p className="mt-4 text-base leading-8 text-mirai-text-secondary">
          {COLUMNS_SECTION_DESCRIPTION}
        </p>

        {columns.length > 0 ? (
          <ul className="mt-12 divide-y divide-mirai-border border-y border-mirai-border">
            {columns.map((column) => (
              <li key={column.slug}>
                <Link
                  href={routes.columnDetail(column.slug) as Route}
                  className="group block py-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent focus-visible:ring-offset-4"
                >
                  <time
                    dateTime={column.created}
                    className="block text-sm leading-6 text-mirai-text-muted"
                  >
                    {formatColumnDate(column.created)}
                  </time>
                  <span className="mt-2 block text-xl font-bold leading-8 text-mirai-text transition-colors [word-break:auto-phrase] group-hover:text-primary-strong md:text-2xl md:leading-10">
                    {column.title}
                  </span>
                  <span className="mt-4 block text-base leading-8 text-mirai-text-secondary">
                    {column.description}
                  </span>
                  <span className="mt-4 flex items-center justify-between gap-4">
                    <span className="text-sm font-bold leading-6 text-mirai-text">
                      {column.author}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-primary-strong">
                      読む
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-12 border-y border-mirai-border py-8 text-base leading-8 text-mirai-text-secondary">
            まだ記事がありません。
          </p>
        )}
      </div>
    </div>
  );
}
