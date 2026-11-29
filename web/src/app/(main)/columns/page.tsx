import type { Metadata } from "next";
import { ColumnsPage } from "@/features/columns/server/components/columns-page";
import { getColumns } from "@/features/columns/server/loaders/get-columns";
import {
  COLUMNS_SECTION_DESCRIPTION,
  COLUMNS_SECTION_NAME,
} from "@/features/columns/shared/constants";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: `${COLUMNS_SECTION_NAME} | みらい議会＠世田谷区`,
  description: COLUMNS_SECTION_DESCRIPTION,
  alternates: {
    canonical: routes.columns(),
  },
};

export default function ColumnsRoute() {
  return <ColumnsPage columns={getColumns()} />;
}
