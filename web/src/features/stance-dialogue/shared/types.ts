/**
 * 立場をこえる対話（賛否を選び、あえて反対側のAIと話して折衷案を探す）の型。
 * 題材ごとの中身（声・事実・折衷の種）は DialogueTopic にまとめる。
 */

export const STANCES = ["for", "lean_for", "lean_against", "against"] as const;
export type Stance = (typeof STANCES)[number];

export const SIDES = ["for", "against"] as const;
export type Side = (typeof SIDES)[number];

/** 声や事実につける札。だれの言葉・数字なのかを画面で必ず示す。 */
export const MATERIAL_KINDS = [
  "resident_voice",
  "ward_explanation",
  "council_statement",
  "plan_fact",
  "forecast",
] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export const MATERIAL_KIND_LABELS: Record<MaterialKind, string> = {
  resident_voice: "区が紹介した住民の声",
  ward_explanation: "区の説明",
  council_statement: "議会での発言",
  plan_fact: "計画の数字",
  forecast: "計画する側の予測",
};

export type Material = {
  id: string;
  /** neutral は、どちらの側のAIも、まとめ役も使える事実。 */
  side: Side | "neutral";
  theme: string;
  /** AIが話の種にする要旨。原文にない事実を足さない。 */
  summary: string;
  /** 記録に残っている原文。言い換えと分けて見せる。 */
  quote?: string;
  kind: MaterialKind;
  sourceLabel: string;
  sourceUrl?: string;
  /** みらい議会に公開済みの記事があるときの案件ID。 */
  billId?: string;
};

export type StanceReason = {
  id: string;
  side: Side;
  label: string;
  /** この理由を選んだ人に、反対側のAIが最初に出す材料。 */
  counterMaterialIds: readonly string[];
};

/** 前提の絵柄。画面でアイコンに置きかえる。 */
export type PremiseIcon = "height" | "homes" | "walk" | "wind";

/** 歩み寄りの種の絵柄。画面でアイコンに置きかえる。 */
export type SeedIcon = "compare" | "money" | "shop" | "wind" | "talk" | "lower";

export type BridgeSeed = {
  id: string;
  icon: SeedIcon;
  title: string;
  detail: string;
  /** この案で、賛成側の大事なことがどう守られるか。 */
  keepsFor: string;
  /** この案で、反対側の大事なことがどう守られるか。 */
  keepsAgainst: string;
  /** この案でも残る課題。都合のよい面だけを見せない。 */
  openIssue: string;
  materialIds: readonly string[];
};

export type SideProfile = {
  /** 立場を選ぶ画面の呼び名（例: 賛成）。 */
  label: string;
  /** この側の役をするAIの呼び名（例: 賛成役のAI）。 */
  counterpartName: string;
  /** 対話の最初に、この側の役のAIが言う主張。材料にあることだけで、短く書く。 */
  openingClaim: string;
  /** この側がいちばん守りたいもの。まとめの画面で並べて見せる。 */
  coreValue: string;
};

export type DialogueTopic = {
  slug: string;
  title: string;
  /** 賛否を選んでもらう対象。画面では、このあとに「あなたの考えに近いのは」と続ける。 */
  question: string;
  /**
   * 立場を選ぶ前に見せる前提。話し合いの手がかりになる事実を、どちらの側にも寄せずに並べる。
   * 材料のIDで出どころを示す。
   */
  premise: readonly {
    icon: PremiseIcon;
    /** ひと目で分かる見出しと値。くわしい文は text に書く。 */
    label: string;
    value: string;
    /** 値の下に小さく添える断り（だれの説明か、対策をするとどうなるか、など）。 */
    note?: string;
    text: string;
    materialId: string;
  }[];
  /** 手続きのいまの状況（まだ決まっていない、など）。手続きが進んだら差し替える。 */
  status: { text: string; materialId: string };
  /** いつの時点で確かめた内容か。 */
  statusNote: string;
  /** 両側の声を同じ数だけ並べていることの断り書きと、実際の割合を示す材料。 */
  balanceNote: { text: string; materialId: string };
  stanceLabels: Record<Stance, string>;
  sides: Record<Side, SideProfile>;
  reasons: readonly StanceReason[];
  materials: readonly Material[];
  seeds: readonly BridgeSeed[];
  /** 区の公式ページなど、外への出口。 */
  exits: readonly { label: string; url: string }[];
  /** みらい議会に公開済みの関連記事。 */
  relatedBills: readonly { label: string; billId: string }[];
};

export const MESSAGE_ROLES = ["user", "counterpart"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

/**
 * 相手のAIの発言がどの段階のものか。
 * - listen: 最初のあいさつと問い
 * - exchange: 受け＋相手の側の主張を1つ＋問い
 * - mirror: 「相手の側が守りたいものは何だと思うか」を聞く
 * - handoff: 答えを受け止め、役を降りる
 * - pause: 安全の案内。段階を進めず、利用者の発言も保存しない
 */
export const MESSAGE_PHASES = [
  "listen",
  "exchange",
  "mirror",
  "handoff",
  "pause",
] as const;
export type MessagePhase = (typeof MESSAGE_PHASES)[number];
/** 相手のAIが、利用者の発言に返すときの段階。 */
export type ReplyPhase = Extract<
  MessagePhase,
  "exchange" | "mirror" | "handoff"
>;

export type DialogueMessage = {
  id: string;
  role: MessageRole;
  phase: MessagePhase;
  turnIndex: number;
  content: string;
  sourceIds: string[];
  quickReplies: string[];
};

export const BRIDGE_CHOICES = ["bridge", "no_bridge"] as const;
export type BridgeChoice = (typeof BRIDGE_CHOICES)[number];

/** 最後にまとめる1枚のカード。4つとも利用者が書き直せる。 */
export type DialogueCard = {
  startingPoint: string;
  understood: string;
  proposal: string;
  openQuestion: string;
};
