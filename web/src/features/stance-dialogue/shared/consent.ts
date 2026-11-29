/** 同意の文面を変えたら、この版も変える。どの文面に同意したかを会話ごとに残すため。 */
export const STANCE_DIALOGUE_CONSENT_VERSION = "2026-11-29-v3";

export type ConsentIcon = "save" | "use" | "send" | "ai";

/**
 * 始める前に確かめてもらうこと。
 * 見出しで要点が分かり、下の文で細かいところまで読めるようにしてある。
 * 見出しだけでは伝わらないこと（アカウントへのひもづけ、使いみち）は、下の文の先頭に書く。
 */
export const STANCE_DIALOGUE_CONSENT_ITEMS: readonly {
  icon: ConsentIcon;
  title: string;
  detail: string;
}[] = [
  {
    icon: "save",
    title: "立場と会話を、保存します",
    detail:
      "ログイン中はそのアカウントに、それ以外はこの端末だけの匿名のIDに、ひもづけてこのサイトに保存します。名前やメールアドレスは聞きません。",
  },
  {
    icon: "use",
    title: "保存した内容の使いみち",
    detail:
      "対話の仕組みを良くするためと、どんな歩み寄りの案が出たかをまとめるために使います。個人が分かる形では公開しません。",
  },
  {
    icon: "send",
    title: "AIの提供会社へ送ります",
    detail:
      "返事を作るために、会話の内容を送ります。名前、住所、連絡先など、個人が分かることは書かないでください。",
  },
  {
    icon: "ai",
    title: "相手は実在の人ではありません",
    detail:
      "賛成役・反対役として意見を言うAIです。話す中身は、区の資料や会議の記録に残っている声をもとにしています。区や議会の公式な見解ではありません。",
  },
];

export const STANCE_DIALOGUE_DISCLAIMER =
  "これは世論調査や投票ではなく、区への正式な意見の提出にもなりません。";
