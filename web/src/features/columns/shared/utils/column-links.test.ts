import { describe, expect, it } from "vitest";
import {
  buildColumnShareLinks,
  getColumnImageSrc,
  isColumnImageFileName,
} from "./column-links";

describe("getColumnImageSrc", () => {
  it("記事ごとの画像フォルダの中のパスを返す", () => {
    expect(getColumnImageSrc("chitose-karasuyama-140m", "eyecatch.jpg")).toBe(
      "/images/columns/chitose-karasuyama-140m/eyecatch.jpg"
    );
  });
});

describe("isColumnImageFileName", () => {
  it("英小文字・数字・記号の名前の画像ファイルを通す", () => {
    expect(isColumnImageFileName("scene-140m.jpg")).toBe(true);
    expect(isColumnImageFileName("eyecatch_v2.webp")).toBe(true);
  });

  it("フォルダの外を指す名前や、決めていない種類は通さない", () => {
    expect(isColumnImageFileName("../secret.jpg")).toBe(false);
    expect(isColumnImageFileName("sub/scene.jpg")).toBe(false);
    expect(isColumnImageFileName("Scene.JPG")).toBe(false);
    expect(isColumnImageFileName("scene.gif")).toBe(false);
    expect(isColumnImageFileName("https://example.com/a.jpg")).toBe(false);
  });
});

describe("buildColumnShareLinks", () => {
  // 記号をふくむ題名でも、宛先の側で元の文に戻ること
  const title = "A&B #1 + 100%？ 駅前の計画";
  const url = "https://civictech-setagaya.org/columns/ekimae";
  const links = buildColumnShareLinks(title, url);

  it("X には、題名と URL を別々に渡す", () => {
    const shareUrl = new URL(links.x);

    expect(shareUrl.origin + shareUrl.pathname).toBe(
      "https://twitter.com/intent/tweet"
    );
    expect([...shareUrl.searchParams.keys()]).toEqual(["text", "url"]);
    expect(shareUrl.searchParams.get("text")).toBe(title);
    expect(shareUrl.searchParams.get("url")).toBe(url);
  });

  it("LINE には、題名と URL を1つの文にして渡す", () => {
    const [base, message] = links.line.split("?");

    expect(base).toBe("https://line.me/R/msg/text/");
    // 記号と空白を生のまま入れない（宛先で別の意味に読まれるため）
    expect(message).not.toMatch(/[ &#+]/u);
    expect(decodeURIComponent(message)).toBe(`${title} ${url}`);
  });
});
