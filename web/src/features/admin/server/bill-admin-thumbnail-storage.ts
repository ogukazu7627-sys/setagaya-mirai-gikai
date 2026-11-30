import "server-only";

import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import {
  BILL_THUMBNAIL_MAX_FILE_SIZE,
  BILL_THUMBNAIL_MIME_TYPES,
} from "../shared/admin-bill-thumbnail-api";
import type { AdminSupabaseClient } from "./bill-admin-shared";

const THUMBNAIL_BUCKET = "bill-thumbnails";
const OPTIMIZED_THUMBNAIL_EXTENSION = "webp";
const OPTIMIZED_THUMBNAIL_MIME_TYPE = "image/webp";
const OPTIMIZED_THUMBNAIL_MAX_WIDTH = 1600;
const OPTIMIZED_THUMBNAIL_QUALITY = 82;

function thumbnailExtensionFromMimeType(mimeType: string) {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "bin";
  }
}

function isSharpLoadError(error: unknown) {
  if (!(error instanceof Error)) return false;

  return (
    error.message.includes('Could not load the "sharp" module') ||
    error.message.includes("Failed to load external module sharp")
  );
}

async function ensureThumbnailBucket(supabase: AdminSupabaseClient) {
  const { error } = await supabase.storage.getBucket(THUMBNAIL_BUCKET);
  if (!error) return;

  const { error: createError } = await supabase.storage.createBucket(
    THUMBNAIL_BUCKET,
    {
      public: true,
      fileSizeLimit: BILL_THUMBNAIL_MAX_FILE_SIZE,
      allowedMimeTypes: [...BILL_THUMBNAIL_MIME_TYPES],
    }
  );

  if (createError && !/already exists/i.test(createError.message)) {
    throw createError;
  }
}

async function optimizeThumbnailFile(file: File) {
  const input = Buffer.from(await file.arrayBuffer());

  try {
    const { default: sharp } = await import("sharp");
    const body = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({
        width: OPTIMIZED_THUMBNAIL_MAX_WIDTH,
        withoutEnlargement: true,
      })
      .webp({
        quality: OPTIMIZED_THUMBNAIL_QUALITY,
        effort: 4,
      })
      .toBuffer();

    return {
      body,
      contentType: OPTIMIZED_THUMBNAIL_MIME_TYPE,
      extension: OPTIMIZED_THUMBNAIL_EXTENSION,
    };
  } catch (error) {
    if (isSharpLoadError(error)) {
      console.warn(
        "Sharp is unavailable in this runtime; uploading the original thumbnail."
      );

      return {
        body: input,
        contentType: file.type,
        extension: thumbnailExtensionFromMimeType(file.type),
      };
    }

    throw new Error(
      "サムネイル画像の軽量化に失敗しました。JPEG、PNG、WebPの通常画像を選択してください。"
    );
  }
}

/** 画像をWebP（幅1600px以内）に軽くして bill-thumbnails に置き、公開URLを返す。 */
export async function uploadBillThumbnail(
  supabase: AdminSupabaseClient,
  billId: string,
  file: File
): Promise<string> {
  await ensureThumbnailBucket(supabase);

  const optimizedThumbnail = await optimizeThumbnailFile(file);
  const objectPath = `${billId}/${randomUUID()}.${optimizedThumbnail.extension}`;

  const { error } = await supabase.storage
    .from(THUMBNAIL_BUCKET)
    .upload(objectPath, optimizedThumbnail.body, {
      cacheControl: "31536000",
      contentType: optimizedThumbnail.contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`サムネイルのアップロードに失敗しました: ${error.message}`);
  }

  const { data } = supabase.storage
    .from(THUMBNAIL_BUCKET)
    .getPublicUrl(objectPath);

  return data.publicUrl;
}

/** 保存に失敗したときの後片付け。消せなくても元のエラーを優先する。 */
export async function removeBillThumbnail(
  supabase: AdminSupabaseClient,
  publicUrl: string
): Promise<void> {
  const objectPath = publicUrl.split(`/${THUMBNAIL_BUCKET}/`)[1];
  if (!objectPath) return;

  const { error } = await supabase.storage
    .from(THUMBNAIL_BUCKET)
    .remove([objectPath]);
  if (error) {
    console.warn(`Failed to remove orphan thumbnail: ${error.message}`);
  }
}
