import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ColumnDetailPage } from "@/features/columns/server/components/column-detail-page";
import { getColumnBySlug } from "@/features/columns/server/loaders/get-columns";
import { COLUMNS_SECTION_NAME } from "@/features/columns/shared/constants";
import {
  COLUMN_EYECATCH_SIZE,
  getColumnImageSrc,
} from "@/features/columns/shared/utils/column-links";
import { toColumnIsoDate } from "@/features/columns/shared/utils/format-column-date";
import { routes } from "@/lib/routes";

// 本文のリンクは、リンク先の記事がいま公開されているかで出し分ける。
// ビルド時の結果を使い回さないよう、表示のたびに確かめる。
export const dynamic = "force-dynamic";

interface ColumnDetailRouteProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ColumnDetailRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const column = getColumnBySlug(slug);

  if (!column) {
    return {
      title: `${COLUMNS_SECTION_NAME}が見つかりません | みらい議会＠世田谷区`,
    };
  }

  const canonical = routes.columnDetail(column.slug);
  // 見出し画像があれば、共有のカードにもそれを使う
  const shareImage = column.eyecatch
    ? {
        url: getColumnImageSrc(column.slug, column.eyecatch.fileName),
        ...COLUMN_EYECATCH_SIZE,
        alt: column.eyecatch.alt,
      }
    : "/ogp.jpg";

  return {
    title: `${column.title} | ${COLUMNS_SECTION_NAME} | みらい議会＠世田谷区`,
    description: column.description,
    authors: [{ name: column.author }],
    alternates: {
      canonical,
    },
    openGraph: {
      title: column.title,
      description: column.description,
      type: "article",
      url: canonical,
      publishedTime: toColumnIsoDate(column.created),
      modifiedTime: toColumnIsoDate(column.updated),
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: column.title,
      description: column.description,
      images: [shareImage],
    },
  };
}

export default async function ColumnDetailRoute({
  params,
}: ColumnDetailRouteProps) {
  const { slug } = await params;
  const column = getColumnBySlug(slug);

  if (!column) {
    notFound();
  }

  return <ColumnDetailPage column={column} />;
}
