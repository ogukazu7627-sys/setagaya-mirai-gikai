import "server-only";

import { env } from "@/lib/env";
import { routes } from "@/lib/routes";
import type { Column } from "../../shared/types";
import { getPublishedBillIds } from "../loaders/get-published-bill-ids";
import { ColumnArticle } from "./column-article";

interface ColumnDetailPageProps {
  column: Column;
}

export async function ColumnDetailPage({ column }: ColumnDetailPageProps) {
  const publishedBillIds = await getPublishedBillIds(column.billIds);
  const shareUrl = new URL(
    routes.columnDetail(column.slug),
    env.webUrl
  ).toString();

  return (
    <ColumnArticle
      column={column}
      publishedBillIds={publishedBillIds}
      shareUrl={shareUrl}
    />
  );
}
