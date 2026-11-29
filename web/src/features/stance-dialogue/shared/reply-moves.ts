/**
 * 相手のAIの「返し方」。毎回おなじ形の返事にならないよう、今回はどの返し方にするかをこちらで決めて渡す。
 * 言い切って終える返し方と、問いで終える返し方を、かわりばんこに並べてある。
 */
export const REPLY_MOVES = [
  "ひとことで言い返して、理由をひとつだけ添えます。問いにはせず、言い切って終えます。",
  "利用者の言葉をつかまえて、短く聞き返します（「『〜』って、どのくらいですか？」のように）。新しい材料は出しません。",
  "何がもっともなのかを自分の言葉で認めてから、「ただ」と押し返します。問いにはせず、言い切って終えます。",
  "材料をひとつ出して、「これでも、そう思いますか」と利用者に返します。",
  "自分の側の弱いところを先に認めてから、それでも譲れない点を、気持ちをこめて言います。問いにはせず、言い切って終えます。",
  "利用者の考えどおりになったら、その先はどうなると思うかを尋ねます（「そうなったら、〜はどうしますか？」のように）。新しい材料は出しません。",
] as const;

/**
 * 今回の返し方を選ぶ。
 * 対話ごとに始まりをずらし（seed）、返事のたびに1つずつ進めるので、同じ対話の中で形が重ならない。
 */
export function pickReplyMove(seed: number, turnNumber: number): string {
  const count = REPLY_MOVES.length;
  const index = (((seed + turnNumber) % count) + count) % count;
  return REPLY_MOVES[index];
}

/** 対話のIDから、返し方の始まりを決める数を作る。 */
export function replyMoveSeed(sessionId: string): number {
  let sum = 0;
  for (const char of sessionId) sum += char.codePointAt(0) ?? 0;
  return sum;
}
