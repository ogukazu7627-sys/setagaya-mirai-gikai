import "server-only";

import { unstable_cache } from "next/cache";
import { getPublishedBillRedirectReference } from "@/features/bills/server/loaders/get-published-bill-redirect-reference";
import { findPublishedBillById } from "@/features/bills/server/repositories/bill-repository";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  getSetagayaMockBillById,
  isSetagayaMockMode,
} from "@/lib/setagaya-mock";
import { filterPublishedBillIds } from "../../shared/utils/filter-published-bill-ids";

/**
 * 記事ページ（/bills/[id]）がそのまま開く、公開ずみの記事かどうか。
 * 記事ページの getBillById が最初に行う確認と同じ問い合わせで、本文やタグは取らない。
 */
const getCachedIsPublishedBill = unstable_cache(
  async (billId: string): Promise<boolean> =>
    (await findPublishedBillById(billId)) !== null,
  ["column-published-bill"],
  {
    revalidate: 600, // 10分（記事ページと同じ）
    tags: [CACHE_TAGS.BILLS],
  }
);

/**
 * /bills/<ID> を開ける記事かどうか。記事ページ（/bills/[id]）と同じ順で確かめる。
 * 一般質問・予算質問は集約ページへ転送され、それ以外は記事ページがそのまま開く。
 */
async function isBillPageAvailable(billId: string): Promise<boolean> {
  if (isSetagayaMockMode) {
    return getSetagayaMockBillById(billId) !== null;
  }
  if (await getPublishedBillRedirectReference(billId)) {
    return true;
  }
  return getCachedIsPublishedBill(billId);
}

/**
 * 渡した ID のうち、いま公開されていて /bills/<ID> を開けるものを返す。
 * 確かめられなかった ID はリンクにしない（filterPublishedBillIds を参照）。
 */
export function getPublishedBillIds(
  billIds: readonly string[]
): Promise<Set<string>> {
  return filterPublishedBillIds(billIds, isBillPageAvailable, (billId, error) =>
    console.error(`Failed to check published bill: ${billId}`, error)
  );
}
