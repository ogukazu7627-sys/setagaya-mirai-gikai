import { oppositeSide, sideOfStance } from "./side";
import type { DialogueTopic, Side, Stance } from "./types";
import { reasonLabels } from "./topic-lookup";

/**
 * 画面に出る決まった言葉。AIに作らせず、ここで決めておく。
 * 役の名乗り、相手の気持ちを聞く問い、役を降りる言葉は、毎回同じでなければならないため。
 */

function sideVerb(side: Side) {
  return side === "for" ? "賛成する" : "反対する";
}

/** 相手のAIの最初の発言。名乗り、選んだ立場の確認、最初の問い。 */
export function composeOpening(params: {
  topic: DialogueTopic;
  stance: Stance;
  reasonIds: readonly string[];
}) {
  const { topic, stance } = params;
  const counterpartSide = oppositeSide(sideOfStance(stance));
  const labels = reasonLabels(topic, params.reasonIds);
  const chosen =
    labels.length > 0
      ? `あなたは「${topic.stanceLabels[stance]}」を選び、理由に${labels.map((label) => `「${label}」`).join("と")}を挙げてくれました。`
      : `あなたは「${topic.stanceLabels[stance]}」を選んでくれました。`;
  const ask =
    labels.length > 0
      ? `${labels.length > 1 ? "なかでも大事だと思うことについて、" : ""}そう考えるようになったきっかけや、思い浮かぶ場面を教えてください。`
      : "そう考えるいちばんの理由を教えてください。";
  return [
    `こんにちは。私は、この計画に${sideVerb(counterpartSide)}人たちの声を預かっているAIです。実在のだれかではありません。区の資料や会議の記録に残っている言葉をもとに話します。`,
    `${chosen}言い負かすつもりはありません。まず、あなたの考えを聞かせてください。`,
    ask,
  ].join("\n\n");
}

/** 向こう側が守りたいものを、利用者の言葉で言ってもらう問い。 */
export function composeMirrorAsk(counterpartSide: Side) {
  return `ここまで話してみて、この計画に${sideVerb(counterpartSide)}人たちがいちばん守りたいものは、何だと思いましたか？ あなたの言葉で聞かせてください。`;
}

export const ADVANCE_ACKNOWLEDGEMENT =
  "ここまで、考えを聞かせてくれてありがとうございます。";

export const HANDOFF_LINE =
  "私の役はここまでです。ここからは、どちらの側にも立たないまとめ役として、歩み寄れる点を一緒に探します。";

export const FALLBACK_ACKNOWLEDGEMENT = "聞かせてくれてありがとうございます。";

export const FALLBACK_QUESTION = "この声を聞いて、どう感じましたか？";

/** 安全の案内は、AIに書かせない。相談先をまちがえないよう、必ずこの文を出す。 */
export const SAFETY_GUIDANCE =
  "いまの安全をいちばんに考えてください。救急が必要なら119、事件や事故なら110へ連絡してください。このサービスから連絡することはできません。";

/**
 * AIの返事が使えなかったときに、材料の要旨をそのまま紹介する言い方。
 * 要旨は「である」の形で書いてあるので、かぎ括弧に入れて地の文と分ける。
 */
export function composeFallbackPoint(summary: string) {
  const quoted = summary.replaceAll("「", "『").replaceAll("」", "』");
  return `こちらの側の記録から、要旨を1つ紹介します。「${quoted}」`;
}
