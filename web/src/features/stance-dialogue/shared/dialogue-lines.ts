import { oppositeSide, sideOfStance } from "./side";
import type { DialogueTopic, Side, Stance } from "./types";
import { reasonLabels } from "./topic-lookup";

/**
 * 画面に出る決まった言葉。AIに作らせず、ここで決めておく。
 * 最初のひとこと、相手の気持ちを聞く問い、役を降りる言葉は、毎回同じでなければならないため。
 * 相手のAIは、その側の役になりきって短く話すので、決まった言葉も同じ口ぶりにそろえる。
 */

function sideWord(side: Side) {
  return side === "for" ? "賛成" : "反対";
}

/** 利用者が選んだ理由に切りこむ、最初の問い。 */
function openingAsk(stanceLabel: string, labels: readonly string[]) {
  if (labels.length === 0)
    return `あなたは「${stanceLabel}」ですね。いちばんの理由は何ですか？`;
  const quoted = labels.map((label) => `「${label}」`).join("と");
  const question =
    labels.length > 1
      ? "より譲れないのは、どちらですか？"
      : "なぜ、そこがいちばん大事なのですか？";
  return `あなたは「${stanceLabel}」で、理由は${quoted}ですね。${question}`;
}

/**
 * 相手のAIの最初の発言。
 * 役の立場と主張を言い切り、利用者が選んだ理由に切りこむ問いをひとつ置く。
 */
export function composeOpening(params: {
  topic: DialogueTopic;
  stance: Stance;
  reasonIds: readonly string[];
}) {
  const { topic, stance } = params;
  const counterpartSide = oppositeSide(sideOfStance(stance));
  const stanceLabel = topic.stanceLabels[stance];
  const labels = reasonLabels(topic, params.reasonIds);
  const ask = openingAsk(stanceLabel, labels);
  return [
    `私は${sideWord(counterpartSide)}です。${topic.sides[counterpartSide].openingClaim}`,
    ask,
  ].join("\n\n");
}

/** 相手の側が守りたいものを、利用者の言葉で言ってもらう問い。 */
export function composeMirrorAsk(counterpartSide: Side) {
  return `ここまで話して、私たち${sideWord(counterpartSide)}する側がいちばん守りたいものは、何だと思いましたか？ あなたの言葉で聞かせてください。`;
}

export const ADVANCE_ACKNOWLEDGEMENT = "ここまでの考えは、受け取りました。";

export const HANDOFF_LINE =
  "私の役はここまでです。ここからは、どちらの側にも立たないまとめ役として、歩み寄れる点を一緒に探します。";

export const FALLBACK_ACKNOWLEDGEMENT = "言いたいことは分かりました。";

/** 役を降りる返事で、AIの受けが使えなかったとき。相手の気持ちを言葉にしてくれた直後なので、お礼にする。 */
export const HANDOFF_FALLBACK_ACKNOWLEDGEMENT =
  "答えてくれて、ありがとうございます。";

export const FALLBACK_QUESTION = "これについては、どう考えますか？";

/** 安全の案内は、AIに書かせない。相談先をまちがえないよう、必ずこの文を出す。 */
export const SAFETY_GUIDANCE =
  "いまの安全をいちばんに考えてください。救急が必要なら119、事件や事故なら110へ連絡してください。このサービスから連絡することはできません。";

/**
 * AIの返事が使えなかったときに、材料の要旨をそのまま出す言い方。
 * 要旨は「である」の形で書いてあるので、かぎ括弧に入れて地の文と分ける。
 */
export function composeFallbackPoint(summary: string) {
  const quoted = summary.replaceAll("「", "『").replaceAll("」", "』");
  return `こちらからも、ひとつ出します。「${quoted}」`;
}
