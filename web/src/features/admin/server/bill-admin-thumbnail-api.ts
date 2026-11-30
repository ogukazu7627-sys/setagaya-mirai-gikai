import "server-only";

import { createAdminClient } from "@mirai-gikai/supabase";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { env } from "@/lib/env";
import { routes } from "@/lib/routes";
import { isSetagayaMockMode } from "@/lib/setagaya-mock";
import {
  adminBillThumbnailApiFieldsSchema,
  type BillThumbnailTarget,
  billThumbnailColumn,
  checkBillThumbnailFile,
} from "../shared/admin-bill-thumbnail-api";
import { AdminBillSaveError, type BillRow } from "./bill-admin-shared";
import {
  removeBillThumbnail,
  uploadBillThumbnail,
} from "./bill-admin-thumbnail-storage";
import { isFormFile } from "./bill-admin-utils";

export type SaveAdminBillThumbnailApiResponse = {
  success: true;
  billId: string;
  target: BillThumbnailTarget;
  url: string;
  previousUrl: string | null;
  publish_status: BillRow["publish_status"];
  adminEditUrl: string;
  publicUrl: string;
};

function formText(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

/**
 * トークン認証の管理API用。画像ファイルを受け取り、案件のサムネイル（または共有用画像）に設定する。
 * 画像だけの変更なので、下書きに限らず公開済みの案件にも設定できる。
 */
export async function saveAdminBillThumbnailFromFormData(
  formData: FormData
): Promise<SaveAdminBillThumbnailApiResponse> {
  const fields = adminBillThumbnailApiFieldsSchema.safeParse({
    id: formText(formData, "id"),
    target: formText(formData, "target"),
  });
  if (!fields.success) {
    throw new AdminBillSaveError(
      fields.error.issues.map((issue) => issue.message).join(" / "),
      400,
      "invalid_request"
    );
  }

  const { id: billId, target } = fields.data;
  const fileValue = formData.get("file");
  const fileCheck = checkBillThumbnailFile(
    isFormFile(fileValue) ? fileValue : null
  );
  if (!fileCheck.ok) {
    throw new AdminBillSaveError(
      fileCheck.message,
      fileCheck.code === "thumbnail_file_too_large" ? 413 : 400,
      fileCheck.code,
      billId
    );
  }
  const { file } = fileCheck;

  if (isSetagayaMockMode) {
    throw new AdminBillSaveError(
      "現在はローカルのモック表示中です。サムネイルを設定するにはSupabase接続を設定してください。",
      503,
      "mock_mode",
      billId
    );
  }

  const supabase = createAdminClient();
  const column = billThumbnailColumn(target);
  const { data: bill, error: billError } = await supabase
    .from("bills")
    .select(
      "id, publish_status, publication_category, thumbnail_url, share_thumbnail_url"
    )
    .eq("id", billId)
    .maybeSingle();

  if (billError) {
    throw new AdminBillSaveError(
      `サムネイルを設定する案件の確認に失敗しました: ${billError.message}`,
      500,
      "bill_lookup_failed",
      billId
    );
  }

  if (!bill) {
    throw new AdminBillSaveError(
      "サムネイルを設定する案件が見つかりません。",
      404,
      "bill_not_found",
      billId
    );
  }

  // 管理画面と同じく、予算質問の記事にはサムネイルを付けない。
  if (bill.publication_category === "budget") {
    throw new AdminBillSaveError(
      "予算質問の記事にはサムネイルを設定できません。",
      409,
      "thumbnail_not_supported_for_budget",
      billId
    );
  }

  let url: string;
  try {
    url = await uploadBillThumbnail(supabase, billId, file);
  } catch (error) {
    throw new AdminBillSaveError(
      error instanceof Error
        ? error.message
        : "サムネイルのアップロードに失敗しました。",
      500,
      "thumbnail_upload_failed",
      billId
    );
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("bills")
    .update(
      column === "share_thumbnail_url"
        ? { share_thumbnail_url: url, updated_at: now }
        : { thumbnail_url: url, updated_at: now }
    )
    .eq("id", billId);

  if (updateError) {
    await removeBillThumbnail(supabase, url);
    throw new AdminBillSaveError(
      `サムネイルの保存に失敗しました: ${updateError.message}`,
      500,
      "thumbnail_update_failed",
      billId
    );
  }

  revalidateTag(CACHE_TAGS.BILLS);

  return {
    success: true,
    billId,
    target,
    url,
    previousUrl: bill[column],
    publish_status: bill.publish_status,
    adminEditUrl: new URL(routes.adminBillEdit(billId), env.webUrl).toString(),
    publicUrl: new URL(routes.billDetail(billId), env.webUrl).toString(),
  };
}
