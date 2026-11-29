/** 記事の作者の紹介。写真と紹介文は、本人が公開しているものだけを載せる */
export interface ColumnAuthorProfile {
  name: string;
  /** 名前の読み */
  reading: string;
  avatarSrc: string;
  bio: string;
}

const COLUMN_AUTHOR_PROFILES: readonly ColumnAuthorProfile[] = [
  {
    name: "雄倉和輝",
    reading: "おぐら かずき",
    avatarSrc: "/images/columns/authors/ogura-kazuki.jpg",
    bio: "世田谷区議会の動きをやさしい言葉で追えるサイト「みらい議会＠世田谷」をつくっています。東京大学教育学部卒業。一般社団法人次世代の学び創造機構 理事。",
  },
];

const NAME_WITH_READING_PATTERN = /^(.+?)[（(](.+)[）)]$/u;

/**
 * フロントマターの作者名（「名前（読み）」）を、名前と読みに分ける。
 */
export function splitColumnAuthorName(author: string): {
  name: string;
  reading: string;
} {
  const match = author.match(NAME_WITH_READING_PATTERN);
  return match
    ? { name: match[1].trim(), reading: match[2].trim() }
    : { name: author, reading: "" };
}

/**
 * 作者名から紹介を探す。登録のない作者は null（名前だけを出す）。
 */
export function findColumnAuthorProfile(
  author: string
): ColumnAuthorProfile | null {
  const { name } = splitColumnAuthorName(author);
  return (
    COLUMN_AUTHOR_PROFILES.find((profile) => profile.name === name) ?? null
  );
}
