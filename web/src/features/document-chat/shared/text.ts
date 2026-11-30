/** 文字を比べたり探したりするための、表記のそろえ方。 */

const FULL_WIDTH_ALNUM = /[０-９Ａ-Ｚａ-ｚ％]/g;

/** 全角の英数字を半角にし、英字を小文字にする。数字にはさまれた全角の点は、小数点にする。 */
export function foldWidth(text: string) {
  return text
    .replace(FULL_WIDTH_ALNUM, (char) =>
      String.fromCharCode(char.charCodeAt(0) - 0xfee0)
    )
    .replace(/(?<=\d)．(?=\d)/g, ".")
    .toLowerCase();
}

const NOISE_CHAR =
  /[\s\u3000"'“”‘’「」『』（）()［］[\]【】〔〕、，,。・･:：;；!！?？…‥〜～\-－—–|｜]/;
const DIGIT = /\d/;

/**
 * 比べるための形と、その1字ずつが元の文の何文字めだったかの対応。
 * 空白・改行・かっこ・句読点・表の区切り（|）の違いは見ない（AIが引用を囲むかっこを変えたり、表の区切りを落としたりするため）。
 * 文字そのものと数字は変えない。小数点は残す（2.5m と 25m を同じにしない）。
 */
function normalizeWithMap(text: string) {
  const folded = foldWidth(text);
  let normalized = "";
  const map: number[] = [];
  for (let index = 0; index < folded.length; index += 1) {
    const char = folded[index];
    if (char === "." || char === "．") {
      const decimal =
        DIGIT.test(folded[index - 1] ?? "") &&
        DIGIT.test(folded[index + 1] ?? "");
      if (!decimal) continue;
      normalized += ".";
      map.push(index);
      continue;
    }
    if (NOISE_CHAR.test(char)) continue;
    normalized += char;
    map.push(index);
  }
  return { normalized, map };
}

/** 引用が資料にそのままあるかを比べるための形。 */
export function normalizeForMatch(text: string) {
  return normalizeWithMap(text).normalized;
}

/** 文の中の位置（始まりと、終わりの次）。 */
export type TextSpan = { start: number; end: number };

/**
 * 引用が、その箇所の文に（表記の細かな違いを除いて）そのまま含まれていれば、
 * 資料の側の文での位置を返す。含まれていなければ null。
 */
export function findQuoteSpan(
  passageText: string,
  quote: string
): TextSpan | null {
  const needle = normalizeForMatch(quote);
  if (needle.length === 0) return null;
  const { normalized, map } = normalizeWithMap(passageText);
  const at = normalized.indexOf(needle);
  if (at < 0) return null;
  return { start: map[at], end: map[at + needle.length - 1] + 1 };
}

/**
 * 〔 〕で囲んだ所は、資料を文字に起こすときに付けた注記（「〔図の中の文字〕」など）で、資料の文ではない。
 * 画面に「資料の文のまま」として見せる文からは、取りのぞく。
 */
export function withoutNotes(text: string) {
  return text.replace(/〔[^〕]*〕/g, "");
}

/** その範囲が、注記（〔 〕）にかかっているか。注記の内側だけの範囲もふくむ。 */
export function overlapsNote(text: string, span: TextSpan) {
  return [...text.matchAll(/〔[^〕]*〕/g)].some(
    (note) => note.index < span.end && span.start < note.index + note[0].length
  );
}

/** 改行をはさんだ文を、1行にして返す。 */
export function flatten(text: string) {
  return text.replace(/\s*\n\s*/g, " ").trim();
}

/**
 * 引用が、その箇所の文に（表記の細かな違いを除いて）そのまま含まれていれば、
 * 資料の側の文をそのまま切り出して返す。含まれていなければ null。
 */
export function findQuote(passageText: string, quote: string): string | null {
  const span = findQuoteSpan(passageText, quote);
  return span ? flatten(passageText.slice(span.start, span.end)) : null;
}

/** 引用が、その箇所の文に（表記の細かな違いを除いて）そのまま含まれているか。 */
export function containsQuote(passageText: string, quote: string) {
  return findQuote(passageText, quote) !== null;
}

const ERA_BASE: Record<string, number> = {
  令和: 2018,
  平成: 1988,
  昭和: 1925,
  大正: 1911,
};

/**
 * 文の中の和暦の年に、同じ年の西暦を添えた文を返す（その逆も）。
 * 資料は「令和8年」、質問や答えは「2026年」と書くことがあるので、
 * 数字の検査で同じ年だと分かるようにするためのもの。
 */
export function eraVariants(text: string) {
  const folded = foldWidth(text);
  const variants: string[] = [];
  for (const match of folded.matchAll(/(令和|平成|昭和|大正)(\d{1,2})年/g)) {
    const base = ERA_BASE[match[1]];
    variants.push(`${base + Number(match[2])}年`);
  }
  for (const match of folded.matchAll(/((?:19|20)\d{2})年/g)) {
    const year = Number(match[1]);
    if (year >= 2019) variants.push(`令和${year - 2018}年`);
    else if (year >= 1989) variants.push(`平成${year - 1988}年`);
  }
  return variants.join(" ");
}
