import { foldWidth } from "./text";

/**
 * 答えの中の数字・日付が、根拠にした資料の文にあるかを確かめる。
 * 資料にない数字を、もっともらしく足されるのを防ぐための検査。
 *
 * 数字は、すぐ後ろの単位の1文字と組にして比べる（「8階」と「8月」を区別するため）。
 * 言い方が少し違うだけでも引っかかるが、そのときは答えを出さずに資料の文を見せるだけなので、
 * 見逃すよりも安全な側に倒している。
 */

function normalize(text: string) {
  return foldWidth(text)
    .replace(/メートル/g, "m")
    .replace(/パーセント/g, "%")
    .replace(/(?<=\d)[,，](?=\d)/g, "")
    .replace(/[\s　]+/g, "");
}

/**
 * 「3つ」「2点」のような、並べたものを数えるだけの1けたの数字は検査しない
 * （「次の3つの見直し」のように、資料に並んでいるものを数えて言うことがあるため）。
 * 「第5回」「1番地区」のような回や番号は、大事な情報なので検査する。
 */
const COUNTING_SUFFIX = /^[つ点]/;
/**
 * 数字と組にする単位。
 * - 英字と記号はひと続き（25m と 25mm を分ける）
 * - 万・億・千・百は、その次の1文字まで（10万円 と 10万人 を分ける）
 * - それ以外は漢字かカタカナの1文字。ひらがなは助詞なので組にしない
 */
const UNIT = /^(?:[a-z%㎡]+|[万億千百][゠-ヿ一-鿿]?|[゠-ヿ一-鿿])/;

/** 文中の数字を、「25m」「400戸」のように単位つきで拾う。 */
export function extractNumbers(text: string): string[] {
  const normalized = normalize(text);
  const found: string[] = [];
  for (const match of normalized.matchAll(/\d+(?:\.\d+)?/g)) {
    const value = match[0];
    const rest = normalized.slice((match.index ?? 0) + value.length);
    if (/^\d$/.test(value) && COUNTING_SUFFIX.test(rest)) continue;
    found.push(value + (UNIT.exec(rest)?.[0] ?? ""));
  }
  return found;
}

/** 答えの数字のうち、根拠の文に（同じ単位で）出てこないもの。 */
export function findUngroundedNumbers(
  text: string,
  groundingTexts: readonly string[]
): string[] {
  const allowed = new Set(groundingTexts.flatMap(extractNumbers));
  return [...new Set(extractNumbers(text))].filter(
    (value) => !allowed.has(value)
  );
}

/** 漢数字で書いた、単位つきの数（「六十メートル」「八階」「四百戸」など）。 */
const KANJI_NUMBER =
  /[〇一二三四五六七八九十百千万]+(?:メートル|m|階|戸|人|台|年|月|日|回|%|割|倍|棟|号|条|項|㎡|世帯|件|名|億|円)/g;

/**
 * 漢数字で書いた数のうち、根拠の文に同じ書き方で出てこないもの。
 * 算用数字の検査を、漢数字に書きかえてすり抜けるのを防ぐ。
 */
export function findUngroundedKanjiNumbers(
  text: string,
  groundingTexts: readonly string[]
): string[] {
  const ground = groundingTexts.map(normalize).join("\n");
  return [...new Set(normalize(text).match(KANJI_NUMBER) ?? [])].filter(
    (value) => !ground.includes(value)
  );
}

const ERA_BASE: Record<string, number> = {
  令和: 2018,
  平成: 1988,
  昭和: 1925,
  大正: 1911,
};
const ERA_YEAR_MONTH = /(令和|平成|昭和|大正)(\d{1,2})年(\d{1,2})月/g;
const WESTERN_YEAR_MONTH = /((?:19|20)\d{2})年(\d{1,2})月/g;
const MONTH_DAY = /(\d{1,2})月(\d{1,2})日/g;

/** 比べやすいように、「令和8（2026）年」の（西暦）を外す。 */
function normalizeDates(text: string) {
  return normalize(text).replace(
    /(令和|平成|昭和|大正)(\d{1,2})[（(]\d{4}[）)]年/g,
    "$1$2年"
  );
}

/**
 * 答えの中の「年と月」「月と日」の組のうち、根拠の文に同じ組で出てこないもの。
 * 数字を1つずつ比べるだけだと、「令和7年3月」と「令和8年11月」から
 * 「令和8年3月」を作れてしまうので、組でも確かめる。
 */
export function findUngroundedDates(
  text: string,
  groundingTexts: readonly string[]
): string[] {
  const ground = groundingTexts.map(normalizeDates).join("\n");
  const answer = normalizeDates(text);
  const missing = new Set<string>();

  const hasYearMonth = (westernYear: number, month: string) => {
    if (ground.includes(`${westernYear}年${month}月`)) return true;
    return Object.entries(ERA_BASE).some(([era, base]) => {
      const year = westernYear - base;
      return year >= 1 && ground.includes(`${era}${year}年${month}月`);
    });
  };
  for (const [whole, era, year, month] of answer.matchAll(ERA_YEAR_MONTH))
    if (!hasYearMonth(ERA_BASE[era] + Number(year), month)) missing.add(whole);
  for (const [whole, year, month] of answer.matchAll(WESTERN_YEAR_MONTH))
    if (!hasYearMonth(Number(year), month)) missing.add(whole);

  for (const [whole, month, day] of answer.matchAll(MONTH_DAY)) {
    // 「11月15日・16日」「11月15日（日）、16日（月）」のように、月が1回だけ書かれた並びも認める。
    const sameMonth = new RegExp(
      `(?<!\\d)${month}月[^月。\\n]{0,16}?(?<!\\d)${day}日`
    );
    if (!sameMonth.test(ground)) missing.add(whole);
  }
  return [...missing];
}
