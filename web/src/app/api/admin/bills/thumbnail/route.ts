import { saveAdminBillThumbnailFromFormData } from "@/features/admin/server/bill-admin";
import { jsonResponse } from "@/lib/api/response";
import {
  authenticateAdminBillsApiRequest,
  handleAdminBillsApiError,
} from "../_shared";

/**
 * 案件のサムネイル画像を設定する（multipart/form-data）。
 * 項目: id（案件のUUID）、file（JPEG・PNG・WebP、5MBまで）、target（thumbnail | share、省略時 thumbnail）
 * 本番（Vercel）は1リクエスト4.5MBまでなので、それより大きい画像は送る前に縮める。
 * 下書きにも公開済みにも設定できる。差し替え前の画像は消さない（previousUrl で戻せる）。
 */
export async function POST(request: Request) {
  const authError = authenticateAdminBillsApiRequest(request);
  if (authError) return authError;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(
      {
        success: false,
        error: "multipart/form-data で送ってください",
        code: "invalid_form_data",
      },
      400
    );
  }

  try {
    const result = await saveAdminBillThumbnailFromFormData(formData);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleAdminBillsApiError(
      error,
      "Failed to save bill thumbnail",
      "Admin bill thumbnail API error"
    );
  }
}
