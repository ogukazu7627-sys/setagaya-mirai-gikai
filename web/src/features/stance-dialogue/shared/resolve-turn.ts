import {
  ADVANCE_ACKNOWLEDGEMENT,
  composeFallbackReply,
  composeMirrorAsk,
  FALLBACK_REPLY,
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
  restatesUserNumberAsRecord,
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

/** AIが改行を入れてきても、ひと続きの発言として出す。 */
function oneBreath(text: string | undefined) {
  return (text ?? "").trim().replace(/\s*\n\s*/g, "");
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
 * 数字の根拠にしてよい文。
 * - record: 立場を選ぶ前に見せた事実、会話ですでに出した材料、今回示した材料。
 * - withUser: それに加えて、利用者の発言。相手の発言は、利用者の言ったことに触れながら話すので、
 *   利用者が出した数字を口にしてよい。ただし、記録にあることのようには言わせない（isSpeakable）。
 */
function grounds(context: TurnContext, citedTexts: readonly string[]) {
  const shown = findMaterials(context.topic, context.usedMaterialIds).map(
    materialText
  );
  const record = [...premiseTexts(context.topic), ...shown, ...citedTexts];
  return { record, withUser: [...context.userTexts, ...record] };
}

/** 相手の発言として出してよいか。 */
function isSpeakable(
  text: string,
  limit: number,
  ground: { record: readonly string[]; withUser: readonly string[] }
) {
  return (
    isUsable(text, limit, ground.withUser) &&
    !restatesUserNumberAsRecord(text, ground.record)
  );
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
  const reply = oneBreath(response?.reply);
  // ここでは新しい材料を出させないので、今回示した材料は根拠にしない。
  const usable = isSpeakable(
    reply,
    COUNTERPART_LIMITS.reply,
    grounds(context, [])
  );
  return {
    phase: "mirror",
    content: joinParagraphs([
      usable ? reply : ADVANCE_ACKNOWLEDGEMENT,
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
  const reply = oneBreath(response?.reply);
  const replyUsable = isSpeakable(
    reply,
    COUNTERPART_LIMITS.reply,
    grounds(context, citedTexts)
  );
  // 利用者が守りたいものの言い直しは、利用者の発言と、前もって見せた事実にある数字しか使えない。
  const recognition = oneBreath(response?.recognition);
  const recognitionUsable = isUsable(
    recognition,
    COUNTERPART_LIMITS.recognition,
    [...context.userTexts, ...premiseTexts(context.topic)]
  );
  return {
    phase: "handoff",
    content: joinParagraphs([
      replyUsable ? reply : HANDOFF_FALLBACK_ACKNOWLEDGEMENT,
      recognitionUsable ? recognition : "",
      HANDOFF_LINE,
    ]),
    // 発言を決まった言葉に置きかえたときは、根拠の札も出さない。
    sourceIds: replyUsable ? sourceIds : [],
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
  const reply = oneBreath(response?.reply);

  if (!isSpeakable(reply, COUNTERPART_LIMITS.reply, ground)) {
    // 発言が使えないときは、材料の要旨をそのまま出して続ける。
    const fallback = pickFallbackMaterial(context);
    return {
      phase: "exchange",
      content: fallback
        ? composeFallbackReply(fallback.summary)
        : FALLBACK_REPLY,
      sourceIds: fallback ? [fallback.id] : [],
      quickReplies: [],
      storeUser: true,
    };
  }

  // 答えの例は、押すと利用者の発言になる。材料にない数字が発言に混ざらないよう、ここで落とす。
  const quickReplies = [
    ...new Set(
      (response?.quickReplies ?? [])
        .map((item) => item.trim())
        .filter((item) =>
          isUsable(item, COUNTERPART_LIMITS.quickReply, ground.record)
        )
    ),
  ].slice(0, COUNTERPART_LIMITS.quickReplies);

  return {
    phase: "exchange",
    content: reply,
    // 新しい材料を出さない回は、根拠の札も出ない。
    sourceIds,
    quickReplies,
    storeUser: true,
  };
}

/**
 * AIの返事を、画面に出す1つの発言に組み立てる。
 * 材料にない数字が混ざっていたり、長すぎたりする発言は、材料の要旨や決まった言葉に置きかえる。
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
