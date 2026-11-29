import { describe, expect, it } from "vitest";
import { findColumnAuthorProfile, splitColumnAuthorName } from "./authors";

describe("splitColumnAuthorName", () => {
  it("「名前（読み）」を、名前と読みに分ける", () => {
    expect(splitColumnAuthorName("雄倉和輝（おぐら かずき）")).toEqual({
      name: "雄倉和輝",
      reading: "おぐら かずき",
    });
  });

  it("読みがなければ、名前だけを返す", () => {
    expect(splitColumnAuthorName("雄倉和輝")).toEqual({
      name: "雄倉和輝",
      reading: "",
    });
  });
});

describe("findColumnAuthorProfile", () => {
  it("作者名から、写真と紹介文を返す", () => {
    const profile = findColumnAuthorProfile("雄倉和輝（おぐら かずき）");

    expect(profile).toMatchObject({
      name: "雄倉和輝",
      reading: "おぐら かずき",
      avatarSrc: "/images/columns/authors/ogura-kazuki.jpg",
    });
    expect(profile?.bio).toContain("東京大学教育学部卒業");
    // 画面に出すサイトの名前は「みらい議会＠世田谷」と書く
    expect(profile?.bio).toContain("「みらい議会＠世田谷」");
  });

  it("登録のない作者には null を返す", () => {
    expect(findColumnAuthorProfile("山田太郎（やまだ たろう）")).toBeNull();
  });
});
