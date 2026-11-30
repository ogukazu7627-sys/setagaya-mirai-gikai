import { randomUUID } from "node:crypto";
import {
  adminClient,
  cleanupTestBill,
  createTestBill,
} from "@test-utils/utils";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/lib/env";
import { POST } from "./route";

vi.hoisted(() => {
  process.env.ADMIN_API_TOKEN = "test-admin-api-token";
  process.env.NEXT_PUBLIC_SUPABASE_URL =
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    "http://127.0.0.1:54421";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "test-publishable-key";
  delete process.env.NEXT_PUBLIC_SETAGAYA_MOCK_MODE;
  delete process.env.SETAGAYA_MOCK_MODE;
});

const ADMIN_API_TOKEN = "test-admin-api-token";
const THUMBNAIL_BUCKET = "bill-thumbnails";
// 1x1 の透明PNG
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

type ThumbnailApiResponse = {
  success: boolean;
  billId?: string;
  target?: "thumbnail" | "share";
  url?: string;
  previousUrl?: string | null;
  publish_status?: string;
  adminEditUrl?: string;
  publicUrl?: string;
  error?: string;
  code?: string;
};

const billIds: string[] = [];
const uploadedUrls: string[] = [];

function pngFile(name = "thumbnail.png") {
  return new File([TINY_PNG], name, { type: "image/png" });
}

async function postThumbnail(
  fields: Record<string, string | File>,
  token: string | null = ADMIN_API_TOKEN
): Promise<Response> {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return POST(
    new Request("http://localhost/api/admin/bills/thumbnail", {
      method: "POST",
      headers,
      body: formData,
    })
  );
}

async function createBill(
  overrides: Parameters<typeof createTestBill>[0] = {}
) {
  const bill = await createTestBill(overrides);
  billIds.push(bill.id);
  return bill;
}

function storagePathFromPublicUrl(url: string) {
  return url.split(`/${THUMBNAIL_BUCKET}/`)[1];
}

describe("/api/admin/bills/thumbnail", () => {
  beforeEach(() => {
    (env as { adminApiToken?: string }).adminApiToken = ADMIN_API_TOKEN;
  });

  afterAll(async () => {
    const paths = uploadedUrls.map(storagePathFromPublicUrl).filter(Boolean);
    if (paths.length > 0) {
      await adminClient.storage.from(THUMBNAIL_BUCKET).remove(paths);
    }
    await Promise.all(billIds.map((billId) => cleanupTestBill(billId)));
  });

  it("ADMIN_API_TOKEN未設定時は500を返す", async () => {
    (env as { adminApiToken?: string }).adminApiToken = undefined;

    const res = await postThumbnail({ id: randomUUID(), file: pngFile() });

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      code: "admin_api_token_not_configured",
    });
  });

  it("tokenなし・不一致は401を返す", async () => {
    const missingTokenRes = await postThumbnail(
      { id: randomUUID(), file: pngFile() },
      null
    );
    expect(missingTokenRes.status).toBe(401);

    const badTokenRes = await postThumbnail(
      { id: randomUUID(), file: pngFile() },
      "bad-token"
    );
    expect(badTokenRes.status).toBe(401);
  });

  it("multipart/form-dataでない本文は400を返す", async () => {
    const res = await POST(
      new Request("http://localhost/api/admin/bills/thumbnail", {
        method: "POST",
        headers: {
          authorization: `Bearer ${ADMIN_API_TOKEN}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ id: randomUUID() }),
      })
    );

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      code: "invalid_form_data",
    });
  });

  it("UUIDでないidは400を返す", async () => {
    const res = await postThumbnail({ id: "not-a-uuid", file: pngFile() });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      code: "invalid_request",
    });
  });

  it("画像ファイルが無い・形式が違う・大きすぎる場合は拒否する", async () => {
    const id = randomUUID();

    const missingRes = await postThumbnail({ id });
    expect(missingRes.status).toBe(400);
    await expect(missingRes.json()).resolves.toMatchObject({
      code: "thumbnail_file_missing",
    });

    const gifRes = await postThumbnail({
      id,
      file: new File([TINY_PNG], "a.gif", { type: "image/gif" }),
    });
    expect(gifRes.status).toBe(400);
    await expect(gifRes.json()).resolves.toMatchObject({
      code: "thumbnail_file_type_not_allowed",
    });

    const largeRes = await postThumbnail({
      id,
      file: new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    });
    expect(largeRes.status).toBe(413);
    await expect(largeRes.json()).resolves.toMatchObject({
      code: "thumbnail_file_too_large",
    });
  });

  it("存在しないidは404を返す", async () => {
    const res = await postThumbnail({ id: randomUUID(), file: pngFile() });

    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      code: "bill_not_found",
    });
  });

  it("予算質問の記事は409で拒否する", async () => {
    const bill = await createBill({ publication_category: "budget" });

    const res = await postThumbnail({ id: bill.id, file: pngFile() });

    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toMatchObject({
      code: "thumbnail_not_supported_for_budget",
    });
  });

  it("下書きの案件にサムネイルを設定する", async () => {
    const bill = await createBill({ publish_status: "draft" });

    const res = await postThumbnail({ id: bill.id, file: pngFile() });
    const body = (await res.json()) as ThumbnailApiResponse;

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      billId: bill.id,
      target: "thumbnail",
      previousUrl: null,
      publish_status: "draft",
    });
    expect(body.url).toContain(`/${THUMBNAIL_BUCKET}/${bill.id}/`);
    expect(body.publicUrl).toContain(`/bills/${bill.id}`);
    uploadedUrls.push(body.url ?? "");

    const { data: updatedBill } = await adminClient
      .from("bills")
      .select("thumbnail_url, share_thumbnail_url, publish_status")
      .eq("id", bill.id)
      .single();
    expect(updatedBill).toMatchObject({
      thumbnail_url: body.url,
      share_thumbnail_url: null,
      publish_status: "draft",
    });

    const { data: objects } = await adminClient.storage
      .from(THUMBNAIL_BUCKET)
      .list(bill.id);
    expect(objects?.map((object) => object.name)).toContain(
      storagePathFromPublicUrl(body.url ?? "").split("/")[1]
    );
  });

  it("公開済みの案件にも共有用画像を設定でき、公開状態とサムネイルは変えない", async () => {
    const bill = await createBill({ publish_status: "published" });
    const existingThumbnailUrl = "https://example.com/existing-thumbnail.webp";
    const existingShareUrl = "https://example.com/existing-share.webp";
    await adminClient
      .from("bills")
      .update({
        thumbnail_url: existingThumbnailUrl,
        share_thumbnail_url: existingShareUrl,
      })
      .eq("id", bill.id);

    const res = await postThumbnail({
      id: bill.id,
      target: "share",
      file: pngFile("share.png"),
    });
    const body = (await res.json()) as ThumbnailApiResponse;

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      billId: bill.id,
      target: "share",
      previousUrl: existingShareUrl,
      publish_status: "published",
    });
    uploadedUrls.push(body.url ?? "");

    const { data: updatedBill } = await adminClient
      .from("bills")
      .select("thumbnail_url, share_thumbnail_url, publish_status")
      .eq("id", bill.id)
      .single();
    expect(updatedBill).toMatchObject({
      thumbnail_url: existingThumbnailUrl,
      share_thumbnail_url: body.url,
      publish_status: "published",
    });
  });
});
