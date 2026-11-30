import { describe, expect, it } from "vitest";
import {
  adminBillThumbnailApiFieldsSchema,
  BILL_THUMBNAIL_MAX_FILE_SIZE,
  billThumbnailColumn,
  checkBillThumbnailFile,
} from "./admin-bill-thumbnail-api";

const BILL_ID = "1a6f3aae-dcbc-464b-b65d-5cece5358da0";

describe("adminBillThumbnailApiFieldsSchema", () => {
  it("targetを省略するとthumbnailにする", () => {
    expect(
      adminBillThumbnailApiFieldsSchema.parse({ id: ` ${BILL_ID} ` })
    ).toEqual({ id: BILL_ID, target: "thumbnail" });
  });

  it("targetにshareを指定できる", () => {
    expect(
      adminBillThumbnailApiFieldsSchema.parse({ id: BILL_ID, target: "share" })
    ).toEqual({ id: BILL_ID, target: "share" });
  });

  it("UUIDでないidと、決まっていないtargetは拒否する", () => {
    expect(
      adminBillThumbnailApiFieldsSchema.safeParse({ id: "not-a-uuid" }).success
    ).toBe(false);
    expect(
      adminBillThumbnailApiFieldsSchema.safeParse({
        id: BILL_ID,
        target: "hero",
      }).success
    ).toBe(false);
  });
});

describe("checkBillThumbnailFile", () => {
  it("JPEG・PNG・WebPで5MB以下なら受け付ける", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      const file = { type, size: 1024 };
      expect(checkBillThumbnailFile(file)).toEqual({ ok: true, file });
    }
    expect(
      checkBillThumbnailFile({
        type: "image/png",
        size: BILL_THUMBNAIL_MAX_FILE_SIZE,
      })
    ).toMatchObject({ ok: true });
  });

  it("ファイルが無い・空ならthumbnail_file_missing", () => {
    expect(checkBillThumbnailFile(null)).toMatchObject({
      ok: false,
      code: "thumbnail_file_missing",
    });
    expect(
      checkBillThumbnailFile({ type: "image/png", size: 0 })
    ).toMatchObject({ ok: false, code: "thumbnail_file_missing" });
  });

  it("画像以外やGIFはthumbnail_file_type_not_allowed", () => {
    expect(
      checkBillThumbnailFile({ type: "image/gif", size: 1024 })
    ).toMatchObject({ ok: false, code: "thumbnail_file_type_not_allowed" });
    expect(
      checkBillThumbnailFile({ type: "application/pdf", size: 1024 })
    ).toMatchObject({ ok: false, code: "thumbnail_file_type_not_allowed" });
  });

  it("5MBを超えるとthumbnail_file_too_large", () => {
    expect(
      checkBillThumbnailFile({
        type: "image/png",
        size: BILL_THUMBNAIL_MAX_FILE_SIZE + 1,
      })
    ).toMatchObject({ ok: false, code: "thumbnail_file_too_large" });
  });
});

describe("billThumbnailColumn", () => {
  it("targetごとに書きこむ列を返す", () => {
    expect(billThumbnailColumn("thumbnail")).toBe("thumbnail_url");
    expect(billThumbnailColumn("share")).toBe("share_thumbnail_url");
  });
});
