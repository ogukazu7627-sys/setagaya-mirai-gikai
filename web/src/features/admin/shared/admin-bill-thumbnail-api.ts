import { z } from "zod";

export const BILL_THUMBNAIL_MAX_FILE_SIZE = 5 * 1024 * 1024;
export const BILL_THUMBNAIL_MIME_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/** thumbnail は一覧・詳細の画像、share は共有用（OGP）の画像。 */
export const billThumbnailTargetValues = ["thumbnail", "share"] as const;
export type BillThumbnailTarget = (typeof billThumbnailTargetValues)[number];
export type BillThumbnailColumn = "thumbnail_url" | "share_thumbnail_url";

/** トークン認証のサムネイルAPI（multipart/form-data）の文字の項目。 */
export const adminBillThumbnailApiFieldsSchema = z.object({
  id: z.string().trim().uuid("idは案件のUUIDで指定してください"),
  target: z.enum(billThumbnailTargetValues).default("thumbnail"),
});

export type BillThumbnailFileCheck<T> =
  | { ok: true; file: T }
  | {
      ok: false;
      code:
        | "thumbnail_file_missing"
        | "thumbnail_file_type_not_allowed"
        | "thumbnail_file_too_large";
      message: string;
    };

export function checkBillThumbnailFile<
  T extends { type: string; size: number },
>(file: T | null): BillThumbnailFileCheck<T> {
  if (!file || file.size === 0) {
    return {
      ok: false,
      code: "thumbnail_file_missing",
      message: "サムネイルの画像ファイルを指定してください。",
    };
  }

  if (!BILL_THUMBNAIL_MIME_TYPES.includes(file.type)) {
    return {
      ok: false,
      code: "thumbnail_file_type_not_allowed",
      message: "サムネイルはJPEG、PNG、WebPの画像を選択してください。",
    };
  }

  if (file.size > BILL_THUMBNAIL_MAX_FILE_SIZE) {
    return {
      ok: false,
      code: "thumbnail_file_too_large",
      message: "サムネイルは5MB以下の画像を選択してください。",
    };
  }

  return { ok: true, file };
}

export function billThumbnailColumn(
  target: BillThumbnailTarget
): BillThumbnailColumn {
  return target === "share" ? "share_thumbnail_url" : "thumbnail_url";
}
