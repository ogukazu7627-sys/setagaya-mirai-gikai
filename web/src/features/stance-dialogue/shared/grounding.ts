import type { DialogueTopic, Material, Side } from "./types";

/**
 * AIの発言に出てくる数字が、根拠にした材料か利用者の発言にあるかを確かめる。
 * 材料にない数字を、もっともらしく足されるのを防ぐための検査。
 *
 * 数字は、すぐ後ろの単位の1文字と組にして比べる（「9割」と「9月」を区別するため）。
 * 言い方が少し違うだけでも引っかかるが、そのときは材料の要旨に置きかわるだけなので、
 * 見逃すよりも安全な側に倒している。漢数字（三割など）は見ていない。
 */

function normalize(text: string) {
  return text
    .replace(/[０-９Ａ-Ｚａ-ｚ％．]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) - 0xfee0)
    )
    .replace(/メートル/g, "m")
    .replace(/パーセント/g, "%")
    .replace(/(\d)[,，](?=\d)/g, "$1");
}

/** 「1つ」「2点」のような、ものを数えるだけの1けたの数字は検査しない。 */
const COUNTING_SUFFIX = /^[つ点回番]/;
/**
 * 数字と組にする単位。
 * - 英字と記号はひと続き（140m と 140mm を分ける）
 * - 万・億・千・百は、その次の1文字まで（10万円 と 10万人 を分ける）
 * - それ以外は漢字かカタカナの1文字。ひらがなは助詞なので組にしない
 */
const UNIT =
  /^(?:[a-zA-Z%㎡]+|[万億千百][\u30a0-\u30ff\u4e00-\u9fff]?|[\u30a0-\u30ff\u4e00-\u9fff])/;

/** 文中の数字を、「140m」「9割」のように単位つきで拾う。 */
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

export function findUngroundedNumbers(
  text: string,
  groundingTexts: readonly string[]
): string[] {
  const allowed = new Set(groundingTexts.flatMap(extractNumbers));
  return [...new Set(extractNumbers(text))].filter(
    (value) => !allowed.has(value)
  );
}

/** 記録にあることとして話すときの言葉。 */
const RECORD_WORDS =
  /区の|区は|区が|区も|予測|記録|資料|議会|議員|意見書|説明会|審議会/;
/** 利用者の話として触れるときの言葉。 */
const USER_WORDS = /あなた|おっしゃ|さっき|先ほど/;

/**
 * 利用者だけが口にした数字を、記録にあることのように言っている文があるか。
 * 相手の発言は、利用者の数字に触れてよい（「あなたの言う10階建てなら」）。
 * ただ、「区の説明では、200mになります」のように、利用者が持ちこんだ数字を
 * 区や資料の話として言い直すと、裏づけのない数字に根拠があるように見えてしまう。
 */
export function restatesUserNumberAsRecord(
  text: string,
  recordTexts: readonly string[]
): boolean {
  const outsideRecord = new Set(findUngroundedNumbers(text, recordTexts));
  if (outsideRecord.size === 0) return false;
  const sentences = text.match(/[^。！？!?]+[。！？!?]*/g) ?? [text];
  return sentences.some(
    (sentence) =>
      extractNumbers(sentence).some((value) => outsideRecord.has(value)) &&
      RECORD_WORDS.test(sentence) &&
      !USER_WORDS.test(sentence)
  );
}

export function materialText(material: Material) {
  return [
    material.theme,
    material.summary,
    material.quote ?? "",
    material.sourceLabel,
  ].join("\n");
}

/** その側のAIが使ってよい材料（自分の側の声と、共通の事実）。 */
export function materialsForSide(topic: DialogueTopic, side: Side) {
  return topic.materials.filter(
    (material) => material.side === side || material.side === "neutral"
  );
}

/** AIが返した材料のIDのうち、実在して、その側が使ってよいものだけを残す。 */
export function keepAllowedSourceIds(
  topic: DialogueTopic,
  side: Side,
  sourceIds: readonly string[]
): string[] {
  const allowed = new Set(
    materialsForSide(topic, side).map((material) => material.id)
  );
  return [...new Set(sourceIds)].filter((id) => allowed.has(id));
}

export function findMaterials(
  topic: DialogueTopic,
  ids: readonly string[]
): Material[] {
  return ids.flatMap((id) => {
    const material = topic.materials.find((item) => item.id === id);
    return material ? [material] : [];
  });
}
