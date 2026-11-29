import "server-only";

import type { Column } from "../../shared/types";
import { getPublishedBillIds } from "../loaders/get-published-bill-ids";
import { ColumnArticle } from "./column-article";

interface ColumnDetailPageProps {
  column: Column;
}

export async function ColumnDetailPage({ column }: ColumnDetailPageProps) {
  const publishedBillIds = await getPublishedBillIds(column.billIds);

  return <ColumnArticle column={column} publishedBillIds={publishedBillIds} />;
}
