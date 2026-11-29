import { describe, expect, it } from "vitest";
import { sourceHref } from "./source-href";
import { testDocument } from "./test-helpers";

describe("sourceHref", () => {
  it("PDF は、ページ番号を付けて開く", () => {
    expect(
      sourceHref(testDocument({ url: "https://example.com/43.pdf" }), 30)
    ).toBe("https://example.com/43.pdf#page=30");
  });

  it("PDF でない資料（区のページ）は、そのまま開く", () => {
    expect(
      sourceHref(
        testDocument({ url: "https://example.com/18122.html", isPdf: false }),
        1
      )
    ).toBe("https://example.com/18122.html");
  });

  it("もとのリンクに # が付いていても、ページ番号は1つだけにする", () => {
    expect(
      sourceHref(testDocument({ url: "https://example.com/43.pdf#page=2" }), 5)
    ).toBe("https://example.com/43.pdf#page=5");
  });
});
