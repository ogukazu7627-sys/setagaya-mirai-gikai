/**
 * 資料チャット：ある1つの事案について、区の公式資料の文だけをもとに答えるAIチャット。
 * 資料は、ページごとの小さな「箇所」に分けて持つ。
 */

export const SOURCE_KINDS = [
  "decision",
  "handout",
  "record",
  "opinions",
  "newsletter",
  "expert",
  "council",
  "web",
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

/** 資料の種類の札。答えの根拠が「だれの、どんな文書か」を見分けるために出す。 */
export const SOURCE_KIND_LABELS: Record<SourceKind, string> = {
  decision: "区が決めた文書",
  handout: "説明会・意見交換会の配布資料",
  record: "開催記録・議事要旨",
  opinions: "寄せられた意見と区の考え方",
  newsletter: "区のおしらせ",
  expert: "専門家のコメント",
  council: "区議会への報告資料",
  web: "区のホームページ",
};

export type SourceDocument = {
  id: string;
  title: string;
  /** 区のページの「時期」の欄などに書かれている時期。 */
  period: string;
  /** 新しい順に並べるための日付（YYYY-MM-DD）。画面には出さない。 */
  sortKey: string;
  kind: SourceKind;
  /** 資料そのもの（PDF か、区のページ）。 */
  url: string;
  /** その資料が載っている区のページ。 */
  pageUrl: string;
  pages: number;
  note: string;
  isPdf: boolean;
};

export type Passage = {
  id: string;
  docId: string;
  page: number;
  /** その箇所にかかる見出し（話題と、だれの言葉か）。本文には含まれない。 */
  context: string;
  /**
   * その箇所が「だれの言葉か」を示す、資料の中の印（「世田谷区の考え方」「ご意見及びご質問」など）。
   * 資料に印が無い箇所は空。
   */
  role: string;
  /** 資料の文。全角の英数字を半角にし、行の折り返しをつないだほかは、そのまま。 */
  text: string;
  /** 画像だけのページを、文字に起こしたものか（AIが画像を見て起こし、機械の読み取りと突き合わせた）。 */
  fromImage: boolean;
};

export type DocumentChatStatusItem = {
  label: string;
  body: string;
  /** この日（YYYY-MM-DD）を過ぎたら出さない。 */
  until?: string;
};

export type DocumentChatContact = {
  label: string;
  name: string;
  phone: string;
};

export type DocumentChatSynonym = {
  /** 質問にこの言葉のどれかがあれば、 */
  when: readonly string[];
  /** 資料に出てくるこの言葉でも探す。 */
  add: string;
};

/** 画面にも出す、事案の説明。箇所の本文は含まない（サーバーだけが持つ）。 */
export type DocumentChatTopic = {
  slug: string;
  /** ページの題。 */
  title: string;
  /** AIに渡す、事案の名前。 */
  subject: string;
  lead: string;
  /** 資料を集めて確かめた日（YYYY-MM-DD）。 */
  asOf: string;
  officialPage: { label: string; url: string; updated: string };
  status: readonly DocumentChatStatusItem[];
  suggestions: readonly string[];
  contacts: readonly DocumentChatContact[];
  documents: readonly SourceDocument[];
};

/** サーバーだけが持つ、検索のための設定。 */
export type DocumentChatSearchConfig = {
  /** どの質問にも必ず渡す箇所（最新の案の概要、経緯、問合せ先など）。 */
  pinnedPassageIds: readonly string[];
  synonyms: readonly DocumentChatSynonym[];
};

export type ChatRole = "user" | "assistant";

export type HistoryMessage = { role: ChatRole; text: string };

/**
 * 答えの種類。
 * - answered: 資料の引用で裏づけられた答え
 * - not_found: 資料に見つからなかった
 * - withheld: AIの答えを検査で止めた（引用が資料と合わない、資料にない数字がある など）
 * - no_opinion: 意見や評価を求められた
 * - out_of_scope: この事案と関係のない質問
 */
export const ANSWER_STATUSES = [
  "answered",
  "not_found",
  "withheld",
  "no_opinion",
  "out_of_scope",
] as const;
export type AnswerStatus = (typeof ANSWER_STATUSES)[number];

export type AnswerSource = {
  passageId: string;
  docId: string;
  page: number;
  /** 資料から一字も変えずに抜き出した文。 */
  quote: string;
  /** その箇所にかかる、資料の中の見出し。だれの言葉かを読み手が確かめられるように出す。 */
  context: string;
  fromImage: boolean;
};

export type ChatAnswer = {
  status: AnswerStatus;
  text: string;
  /** 答えの根拠。status が answered のときだけ入る。 */
  sources: AnswerSource[];
  /** 答えられなかったときに見せる、近い内容がありそうな箇所。 */
  related: AnswerSource[];
};
