import type { DialogueMessage, MessagePhase, ReplyPhase } from "./types";

/** 相手のAIが「向こう側の声を1つ出す」返事の回数の上限。 */
export const MAX_EXCHANGE_REPLIES = 3;
/** 「向こう側の気持ちを言葉にする」段階へ、利用者が自分から進めるまでに要る回答の数。 */
export const MIN_ANSWERS_BEFORE_MIRROR = 2;
export const MAX_USER_MESSAGE_LENGTH = 1000;
/**
 * 1つの対話で使える番の数。ふつうは6番までで終わる。
 * 安全の案内は段階を進めないので、くり返されてもAIを呼びつづけないよう、ここで打ち切る。
 */
export const MAX_TURN_INDEX = 12;

export const DIALOGUE_ACTIONS = ["answer", "advance"] as const;
export type DialogueAction = (typeof DIALOGUE_ACTIONS)[number];

/**
 * 利用者がいま何をする番か。
 * - exchange: 相手のAIとやりとりする
 * - mirror: 向こう側が守りたいものを、自分の言葉で答える
 * - bridge: 相手のAIは役を降りた。歩み寄れる点を選ぶ
 */
export type DialogueStage = "exchange" | "mirror" | "bridge";

export type DialogueProgress = {
  stage: DialogueStage;
  nextTurnIndex: number;
  answersGiven: number;
  exchangeRepliesLeft: number;
  canAdvance: boolean;
  usedMaterialIds: string[];
};

/**
 * 段階は、保存された発言の並びから毎回組み立てる。
 * 別に状態を持たないので、発言の保存だけが成功して状態がずれる、ということが起きない。
 * 安全の案内（pause）は段階を進めない。
 */
export function deriveProgress(
  messages: readonly DialogueMessage[]
): DialogueProgress {
  const counted = messages.filter((message) => message.phase !== "pause");
  const counterpart = counted.filter(
    (message) => message.role === "counterpart"
  );
  const lastPhase = counterpart.at(-1)?.phase;
  const nextTurnIndex =
    messages.reduce((max, message) => Math.max(max, message.turnIndex), -1) + 1;
  // 番を使い切ったら、相手のAIとの対話は終わりにして、歩み寄りの段階へ進める。
  const stage: DialogueStage =
    lastPhase === "handoff" || nextTurnIndex > MAX_TURN_INDEX
      ? "bridge"
      : lastPhase === "mirror"
        ? "mirror"
        : "exchange";
  const exchangeReplies = counterpart.filter(
    (message) => message.phase === "exchange"
  ).length;
  const answersGiven = counted.filter(
    (message) => message.role === "user" && message.phase === "exchange"
  ).length;
  return {
    stage,
    nextTurnIndex,
    answersGiven,
    exchangeRepliesLeft: Math.max(0, MAX_EXCHANGE_REPLIES - exchangeReplies),
    canAdvance:
      stage === "exchange" && answersGiven >= MIN_ANSWERS_BEFORE_MIRROR,
    usedMaterialIds: [
      ...new Set(counterpart.flatMap((message) => message.sourceIds)),
    ],
  };
}

export type TurnRejection =
  | "not_started"
  | "bridge_reached"
  | "advance_too_early"
  | "answer_required";

/** この操作を、いまの段階で受けつけてよいか。受けつけないときは理由を返す。 */
export function rejectTurn(
  progress: DialogueProgress,
  action: DialogueAction
): TurnRejection | null {
  if (progress.nextTurnIndex === 0) return "not_started";
  if (progress.stage === "bridge") return "bridge_reached";
  if (progress.stage === "mirror" && action !== "answer")
    return "answer_required";
  if (action === "advance" && !progress.canAdvance) return "advance_too_early";
  return null;
}

/** 利用者の発言を、どの段階のものとして保存するか。 */
export function userMessagePhase(progress: DialogueProgress): MessagePhase {
  return progress.stage === "mirror" ? "mirror" : "exchange";
}

/** 相手のAIの次の発言が、どの段階のものになるか。 */
export function nextCounterpartPhase(
  progress: DialogueProgress,
  action: DialogueAction
): ReplyPhase {
  if (progress.stage === "mirror") return "handoff";
  if (action === "advance" || progress.exchangeRepliesLeft === 0)
    return "mirror";
  return "exchange";
}

/** 画面の進み具合（1: 話す、2: 言葉にする、3: 歩み寄る）。 */
export function progressStep(stage: DialogueStage): 1 | 2 | 3 {
  return stage === "exchange" ? 1 : stage === "mirror" ? 2 : 3;
}
