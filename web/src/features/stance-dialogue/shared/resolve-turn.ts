import {
  ADVANCE_ACKNOWLEDGEMENT,
  composeFallbackPoint,
  composeMirrorAsk,
  FALLBACK_ACKNOWLEDGEMENT,
  FALLBACK_QUESTION,
  HANDOFF_FALLBACK_ACKNOWLEDGEMENT,
  HANDOFF_LINE,
  SAFETY_GUIDANCE,
} from "./dialogue-lines";
import {
  findMaterials,
  findUngroundedNumbers,
  keepAllowedSourceIds,
  materialsForSide,
  materialText,
} from "./grounding";
import {
  type CardDraft,
  COUNTERPART_LIMITS,
  type CounterpartTurn,
  MAX_CARD_FIELD_LENGTH,
} from "./schemas";
import { reasonLabels, selectedSeeds } from "./topic-lookup";
import type {
  BridgeChoice,
  DialogueCard,
  DialogueTopic,
  MessagePhase,
  ReplyPhase,
  Side,
  Stance,
} from "./types";

export type ResolvedTurn = {
  phase: MessagePhase;
  content: string;
  sourceIds: string[];
  quickReplies: string[];
  /** 安全の案内を出すときは、利用者の発言を保存しない。 */
  storeUser: boolean;
};

type TurnContext = {
  topic: DialogueTopic;
  counterpartSide: Side;
  usedMaterialIds: readonly string[];
  preferredMaterialIds: readonly string[];
  userTexts: readonly string[];
};

/** 立場を選ぶ前に見せた事実。相手のAIも、根拠の札なしで口にしてよい。 */
function premiseTexts(topic: DialogueTopic) {
  return [...topic.premise.map((item) => item.text), topic.status.text];
}

function joinParagraphs(paragraphs: readonly string[]) {
  return paragraphs.filter(Boolean).join("\n\n");
}

/** 長さが決まりの中で、数字がすべて根拠の文にあれば、その文を使ってよい。 */
function isUsable(text: string, limit: number, ground: readonly string[]) {
  return (
    text.length > 0 &&
    text.length <= limit &&
    findUngroundedNumbers(text, ground).length === 0
  );
}

/**
 * 何を根拠にしてよいかは、文の役目で分ける。
 * - 受け止めと問い: 利用者の発言を言い直すので、利用者の発言も根拠にしてよい。
 * - 声の紹介と答えの例: 記録として出すので、材料と入口の前提だけ。
 *   利用者が書いた数字を、区の説明のように言い直させないため。
 */
function grounds(context: TurnContext, citedTexts: readonly string[]) {
  const record = [...premiseTexts(context.topic), ...citedTexts];
  return { record, withUser: [...context.userTexts, ...record] };
}

/** AIが示した根拠のうち、使ってよい材料のIDと、その本文。 */
function citedMaterials(
  context: TurnContext,
  response: CounterpartTurn | undefined
) {
  const sourceIds = response
    ? keepAllowedSourceIds(
        context.topic,
        context.counterpartSide,
        response.sourceIds
      ).slice(0, COUNTERPART_LIMITS.sourceIds)
    : [];
  return {
    sourceIds,
    citedTexts: findMaterials(context.topic, sourceIds).map(materialText),
  };
}

/** まだ出していない材料を1つ選ぶ。利用者が選んだ理由に関係するものを先にする。 */
function pickFallbackMaterial(context: TurnContext) {
  const candidates = [
    ...findMaterials(context.topic, context.preferredMaterialIds),
    ...materialsForSide(context.topic, context.counterpartSide).filter(
      (material) => material.side === context.counterpartSide
    ),
  ];
  return (
    candidates.find(
      (material) => !context.usedMaterialIds.includes(material.id)
    ) ?? candidates.at(0)
  );
}

function resolveMirror(
  context: TurnContext,
  response: CounterpartTurn | undefined
): ResolvedTurn {
  const acknowledgement = response?.acknowledgement.trim() ?? "";
  const usable = isUsable(
    acknowledgement,
    COUNTERPART_LIMITS.acknowledgement,
    grounds(context, []).withUser
  );
  return {
    phase: "mirror",
    content: joinParagraphs([
      usable ? acknowledgement : ADVANCE_ACKNOWLEDGEMENT,
      composeMirrorAsk(context.counterpartSide),
    ]),
    sourceIds: [],
    quickReplies: [],
    storeUser: true,
  };
}

function resolveHandoff(
  context: TurnContext,
  response: CounterpartTurn | undefined
): ResolvedTurn {
  const { sourceIds, citedTexts } = citedMaterials(context, response);
  const acknowledgement = response?.acknowledgement.trim() ?? "";
  const acknowledgementUsable = isUsable(
    acknowledgement,
    COUNTERPART_LIMITS.handoff,
    grounds(context, citedTexts).withUser
  );
  // 利用者が守りたいものの言い直しは、利用者の発言にある数字しか使えない。
  const recognition = response?.point.trim() ?? "";
  const recognitionUsable = isUsable(
    recognition,
    COUNTERPART_LIMITS.handoff,
    grounds(context, []).withUser
  );
  return {
    phase: "handoff",
    content: joinParagraphs([
      acknowledgementUsable
        ? acknowledgement
        : HANDOFF_FALLBACK_ACKNOWLEDGEMENT,
      recognitionUsable ? recognition : "",
      HANDOFF_LINE,
    ]),
    // 受け止めを決まった言葉に置きかえたときは、根拠の札も出さない。
    sourceIds: acknowledgementUsable ? sourceIds : [],
    quickReplies: [],
    storeUser: true,
  };
}

function resolveExchange(
  context: TurnContext,
  response: CounterpartTurn | undefined
): ResolvedTurn {
  const { sourceIds, citedTexts } = citedMaterials(context, response);
  const ground = grounds(context, citedTexts);
  // 受けは、認める点が無ければ空でよい。空のときは決まった言葉を足さず、反論から始める。
  // 決まった言葉にするのは、返事そのものが無いときと、受けが長すぎるか数字の裏づけが無いときだけ。
  const acknowledgement = response?.acknowledgement.trim() ?? "";
  const acknowledgementShown =
    response && acknowledgement === ""
      ? ""
      : isUsable(
            acknowledgement,
            COUNTERPART_LIMITS.acknowledgement,
            ground.withUser
          )
        ? acknowledgement
        : FALLBACK_ACKNOWLEDGEMENT;

  // 主張は、根拠の材料が示されていて、数字がその材料にあるときだけ使う。
  const point = response?.point.trim() ?? "";
  const pointUsable =
    sourceIds.length > 0 &&
    isUsable(point, COUNTERPART_LIMITS.point, ground.record);
  const fallback = pointUsable ? undefined : pickFallbackMaterial(context);

  // 声を材料の要旨に置きかえたら、AIの問いは話がかみ合わなくなるので、問いも決まった言葉にする。
  const question = response?.question.trim() ?? "";
  const questionUsable =
    pointUsable &&
    isUsable(question, COUNTERPART_LIMITS.question, ground.withUser);
  // 答えの例は、押すと利用者の発言になる。材料にない数字が発言に混ざらないよう、ここで落とす。
  const quickReplies = questionUsable
    ? [
        ...new Set(
          (response?.quickReplies ?? [])
            .map((reply) => reply.trim())
            .filter((reply) =>
              isUsable(reply, COUNTERPART_LIMITS.quickReply, ground.record)
            )
        ),
      ].slice(0, COUNTERPART_LIMITS.quickReplies)
    : [];

  return {
    phase: "exchange",
    content: joinParagraphs([
      acknowledgementShown,
      pointUsable
        ? point
        : fallback
          ? composeFallbackPoint(fallback.summary)
          : "",
      questionUsable ? question : FALLBACK_QUESTION,
    ]),
    sourceIds: pointUsable ? sourceIds : fallback ? [fallback.id] : [],
    quickReplies,
    storeUser: true,
  };
}

/**
 * AIの返事を、画面に出す1つの発言に組み立てる。
 * 材料にない数字が混ざっていたり、長すぎたりする部分は、材料の要旨や決まった言葉に置きかえる。
 * AIが返事を作れなかったとき（response が undefined）も、同じ置きかえで会話を続けられる。
 */
export function resolveCounterpartTurn(
  params: TurnContext & {
    phase: ReplyPhase;
    response?: CounterpartTurn;
  }
): ResolvedTurn {
  const { phase, response, ...context } = params;
  if (response?.disposition === "safety")
    return {
      phase: "pause",
      content: SAFETY_GUIDANCE,
      sourceIds: [],
      quickReplies: [],
      storeUser: false,
    };
  if (phase === "mirror") return resolveMirror(context, response);
  if (phase === "handoff") return resolveHandoff(context, response);
  return resolveExchange(context, response);
}

type CardSelection = {
  topic: DialogueTopic;
  stance: Stance;
  reasonIds: readonly string[];
  bridgeChoice: BridgeChoice;
  seedIds: readonly string[];
  note: string;
};

/** どの欄も、保存できる長さに収める。長いメモをつなげた欄で、保存したカードが読めなくなるのを防ぐ。 */
export function clampCard(card: DialogueCard): DialogueCard {
  const clamp = (value: string) => value.slice(0, MAX_CARD_FIELD_LENGTH);
  return {
    startingPoint: clamp(card.startingPoint),
    understood: clamp(card.understood),
    proposal: clamp(card.proposal),
    openQuestion: clamp(card.openQuestion),
  };
}

/** AIを使わずに作る、最低限のカード。AIの下書きが使えないときの代わり。 */
export function composeFallbackCard(params: CardSelection): DialogueCard {
  const { topic } = params;
  const labels = reasonLabels(topic, params.reasonIds);
  const seeds = selectedSeeds(topic, params.seedIds);
  const note = params.note.trim();
  const proposal =
    params.bridgeChoice === "bridge"
      ? [
          seeds.length > 0
            ? `私は、${seeds.map((seed) => `「${seed.title}」`).join("と")}という進め方なら、歩み寄れると考えます。`
            : "",
          note,
        ]
          .filter(Boolean)
          .join("\n")
      : note || "いまの時点では、歩み寄れる点を見つけられませんでした。";
  return clampCard({
    startingPoint: [
      `私は、この計画に「${topic.stanceLabels[params.stance]}」の立場です。`,
      labels.length > 0
        ? `理由は、${labels.map((label) => `「${label}」`).join("と")}です。`
        : "",
    ].join(""),
    understood: "",
    proposal,
    openQuestion: seeds.at(0)?.openIssue ?? "",
  });
}

/**
 * まとめ役のAIの下書きを確かめる。
 * 利用者の発言・メモ・選んだ種・会話に出た材料のどれにもない数字が入った欄は、AIを使わない版に置きかえる。
 */
export function resolveCard(
  params: CardSelection & {
    userTexts: readonly string[];
    /** 会話の中で相手のAIが出した材料の本文。利用者がうなずいた数字を、カードに残せるようにする。 */
    shownMaterialTexts?: readonly string[];
    draft?: CardDraft;
  }
): DialogueCard {
  const fallback = composeFallbackCard(params);
  const { draft, topic } = params;
  if (!draft) return fallback;
  const ground = [
    ...params.userTexts,
    params.note,
    ...premiseTexts(topic),
    ...(params.shownMaterialTexts ?? []),
    ...selectedSeeds(topic, params.seedIds).flatMap((seed) => [
      seed.title,
      seed.detail,
      seed.openIssue,
    ]),
  ];
  const pick = (key: keyof DialogueCard) => {
    const value = draft[key].trim();
    return findUngroundedNumbers(value, ground).length === 0
      ? value
      : fallback[key];
  };
  return clampCard({
    startingPoint: pick("startingPoint") || fallback.startingPoint,
    understood: pick("understood"),
    proposal: pick("proposal") || fallback.proposal,
    openQuestion: pick("openQuestion"),
  });
}
