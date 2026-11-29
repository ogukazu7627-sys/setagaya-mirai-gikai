import "server-only";

import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { routes } from "@/lib/routes";
import {
  COLUMNS_SECTION_DESCRIPTION,
  COLUMNS_SECTION_NAME,
} from "../../shared/constants";
import type { Column } from "../../shared/types";
import {
  COLUMN_EYECATCH_SIZE,
  getColumnImageSrc,
} from "../../shared/utils/column-links";
import { ColumnByline } from "./column-author";

interface ColumnsPageProps {
  columns: readonly Column[];
}

export function ColumnsPage({ columns }: ColumnsPageProps) {
  return (
    <div className="min-h-dvh bg-white pb-24 text-mirai-text">
      <div className="mx-auto max-w-[688px] px-6">
        <p className="pt-10 text-sm font-bold text-primary-strong">
          世田谷区議会を、じっくり読む
        </p>
        <h1 className="mt-2 text-[32px] leading-[48px] font-extrabold tracking-[0.02em]">
          {COLUMNS_SECTION_NAME}
        </h1>
        <p className="mt-4 text-base leading-8 text-mirai-text-secondary">
          {COLUMNS_SECTION_DESCRIPTION}
        </p>

        {columns.length > 0 ? (
          <ul className="mt-10 grid gap-10">
            {columns.map((column, index) => (
              <li key={column.slug}>
                <article>
                  <Link
                    href={routes.columnDetail(column.slug) as Route}
                    className="group block"
                  >
                    {column.eyecatch ? (
                      <Image
                        src={getColumnImageSrc(
                          column.slug,
                          column.eyecatch.fileName
                        )}
                        alt=""
                        width={COLUMN_EYECATCH_SIZE.width}
                        height={COLUMN_EYECATCH_SIZE.height}
                        sizes="(min-width: 700px) 640px, 100vw"
                        priority={index === 0}
                        className="aspect-[1200/630] w-full rounded-2xl bg-mirai-surface-gray object-cover"
                      />
                    ) : null}
                    <h2 className="mt-4 text-[22px] leading-9 font-extrabold tracking-[0.02em] transition-colors [word-break:auto-phrase] group-hover:text-primary-strong md:text-2xl md:leading-10">
                      {column.title}
                    </h2>
                    <p className="mt-2 text-[15px] leading-7 text-mirai-text-secondary">
                      {column.description}
                    </p>
                  </Link>
                  <ColumnByline column={column} className="mt-4" />
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-10 border-y border-mirai-border-soft py-8 text-base leading-8 text-mirai-text-secondary">
            まだ記事がありません。
          </p>
        )}
      </div>
    </div>
  );
}
