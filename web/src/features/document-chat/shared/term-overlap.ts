import { foldWidth } from "./text";

/**
 * 答えの言葉が、根拠にした資料の文の言葉と、どのくらい重なっているかを数える。
 *
 * 引用が1つ合っているだけでは、「引用とは関係のない作り話」を止められない。
 * そこで、答えの1文ごとに、漢字やカタカナをふくむ2字の組が、根拠の文にも出てくる割合を見る。
 * 資料の言葉で書いた答えは割合が高く、資料にない話は低くなる。
 *
 * これは言葉の重なりを見るだけで、文の意味（肯定か否定か、など）までは確かめられない。
 */

const WORD_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u;
const HIRAGANA_ONLY = /^[\p{Script=Hiragana}ー]+$/u;

/**
 * 答えがよく使う、資料の出どころや段階を伝えるための言い回し。
 * 資料の文に無くても、重なりの計算では「ある」ものとして扱う。
 */
const ANSWER_PHRASES = foldWidth(
  [
    "今回探した箇所には見当たりませんでした",
    "今回探した箇所では書かれていませんでした",
    "資料の配布資料に開催記録に議事要旨に報告資料に書かれています",
    "と書かれています と説明しています と示されています とされています としています",
    "という意見が出ています という質問が出ています という要望が出ています",
    "所有者は 所有者の説明です 参加者からは 参加者の意見です 周辺住民からは",
    "世田谷区は 区は 区の説明です 区の考えです 区が決めたものではありません",
    "これは案です 案の段階です 想定です 予定です 検討中です 現時点での",
    "決まったものではありません 今後の検討で変わる可能性があります",
    "一方で また ただし なお 同じ 次の 具体的な 直接 内容 項目 確定",
    "令和 平成 昭和 大正 年度 意見交換会 説明会 第 回",
  ].join("\n")
);

/** 文の中の、漢字かカタカナをふくむ2字の組。助詞や語尾だけの組（ひらがなだけ）は数えない。 */
export function contentPairs(text: string): string[] {
  const pairs: string[] = [];
  let previous = "";
  for (const char of foldWidth(text)) {
    if (!WORD_CHAR.test(char)) {
      previous = "";
      continue;
    }
    const pair = previous + char;
    if (previous && !HIRAGANA_ONLY.test(pair)) pairs.push(pair);
    previous = char;
  }
  return pairs;
}

export type TermOverlap = {
  /** 数えた組の数。 */
  total: number;
  /** そのうち、根拠の文（か、決まった言い回し）に出てくる組の数。 */
  covered: number;
};

/** 文の言葉のうち、根拠の文にも出てくるものを数える。 */
export function termOverlap(
  sentence: string,
  groundingTexts: readonly string[]
): TermOverlap {
  const ground = `${ANSWER_PHRASES}\n${foldWidth(groundingTexts.join("\n"))}`;
  const pairs = contentPairs(sentence);
  return {
    total: pairs.length,
    covered: pairs.filter((pair) => ground.includes(pair)).length,
  };
}
