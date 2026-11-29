import type {
  BridgeSeed,
  DialogueTopic,
  Material,
  StanceReason,
} from "../shared/types";

/**
 * 千歳烏山駅前の再開発ビル（高さの上限140m）をめぐる対話の材料。
 *
 * - 声は、区の資料や会議の記録に残っている言葉だけを使う。実在しない人の台詞は作らない。
 * - quote は原文（全角の英数字を半角にしたほかは変えていない）。summary は言い換え。
 * - 期待する声と心配する声を同じくらい並べているので、実際に届いた意見の割合とは違う。
 *   割合は ratio-of-opinions に区の整理のまま置いた。
 * - 2026年11月29日の時点で確かめた内容。手続きが進んだら status と日付を差し替える。
 */

const SOURCES = {
  opinions2026Sep: {
    label: "都市計画の案への意見書の概要（2026年9月受付。区が9月24日に報告）",
    url: "https://www.city.setagaya.lg.jp/documents/36129/2-4.pdf",
  },
  opinions2026Jan: {
    label: "地区計画の変更原案への意見書の要旨（2026年1〜2月受付）",
    url: "https://www.city.setagaya.lg.jp/documents/26896/hp_ikennsyo.pdf",
  },
  draftBriefing: {
    label: "素案説明会の資料（2025年9月）",
    url: "https://www.city.setagaya.lg.jp/documents/26896/2509_setumeikai.pdf",
  },
  draftBriefingQa: {
    label: "素案説明会の質疑応答（2025年9月）",
    url: "https://www.city.setagaya.lg.jp/documents/26896/250903_06kaito.pdf",
  },
  planBriefingQa: {
    label: "原案説明会の質疑応答の要旨（2026年1月）",
    url: "https://www.city.setagaya.lg.jp/documents/26896/04_shitugi.pdf",
  },
  council131: {
    label: "第131回都市計画審議会の参考資料（2026年8月）",
    url: "https://www.city.setagaya.lg.jp/documents/3676/131-02.pdf",
  },
  council132: {
    label: "第132回都市計画審議会の議事録（2026年11月4日）",
    url: "https://www.city.setagaya.lg.jp/documents/3676/132-15.pdf",
  },
  exchange3: {
    label: "第3回街づくり情報交換会の記録（2026年5月17日）",
    url: "https://www.city.setagaya.lg.jp/03683/28928.html",
  },
} as const;

const FOR_MATERIALS: readonly Material[] = [
  {
    id: "for-live-on",
    side: "for",
    theme: "駅前で暮らしと商売を続ける",
    summary:
      "高架化や駅前広場の整備に合わせて、ここに住み続け、商売を続ける方法を、地権者と区が10年以上話し合ってきた。その結果が再開発だ、という地権者の声。",
    quote:
      "10年以上前から地権者と区を交えて話し合ってきており、駅周辺が整備されていく前提で、ここに住み続け、商売し続けていく方法を話し合ってきた結果が再開発事業である。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 6ページ、区域内で土地を持つ人など`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "for-let-go",
    side: "for",
    theme: "住み慣れた建物を手放す決断",
    summary:
      "長く住んできた建物を、地域の将来のために手放すと決めた人がいる。高さだけを取り上げて良し悪しを論じないでほしい、という声。",
    quote:
      "長年この地に居住してきたが、本計画が地域の利便性向上と将来の発展に資するものと判断し、住み慣れた建物を手放す決断をしている。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 38ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "for-walk",
    side: "for",
    theme: "安心して歩ける道",
    summary:
      "歩く場所にゆとりができて、安心して歩けるようになるのはありがたい、という声。",
    quote:
      "歩行者空間にゆとりができ、安全に安心して歩けるようになることはありがたい。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 2ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "for-sidewalk",
    side: "for",
    theme: "歩道の幅",
    summary:
      "駅前通りの歩道はいま3.5m。建物の側に2mの空地を足して、5.5mになる。歩道のない南側のバス通りには、4mの歩く空間ができる計画。",
    kind: "ward_explanation",
    sourceLabel: `${SOURCES.planBriefingQa.label} 3ページ`,
    sourceUrl: SOURCES.planBriefingQa.url,
  },
  {
    id: "for-plaza",
    side: "for",
    theme: "足元の広場",
    summary: "建物の足元に、約1,700㎡と約560㎡の2つの広場を新しくつくる計画。",
    kind: "plan_fact",
    sourceLabel: `${SOURCES.council131.label} 5ページ`,
    sourceUrl: SOURCES.council131.url,
  },
  {
    id: "for-old-buildings",
    side: "for",
    theme: "古い建物",
    summary:
      "再開発の区域にある建物62棟のうち、30棟（48.4%）が古い耐震基準で建てられている。",
    kind: "plan_fact",
    sourceLabel: `${SOURCES.draftBriefing.label} 10ページ、再開発準備組合の検討`,
    sourceUrl: SOURCES.draftBriefing.url,
  },
  {
    id: "for-shelter",
    side: "for",
    theme: "災害のときの居場所",
    summary:
      "災害のとき、街に来ていた人が一時的に身を寄せられる空間を、北の広場や建物の低層部につくることを検討している。",
    kind: "plan_fact",
    sourceLabel: `${SOURCES.draftBriefing.label} 22ページ、再開発準備組合の検討`,
    sourceUrl: SOURCES.draftBriefing.url,
  },
  {
    id: "for-vitality",
    side: "for",
    theme: "街の活気",
    summary: "地域が元気になるなら賛成だ、という声。",
    quote: "地域の活性化につながるものとして賛同いたします。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "for-decline",
    side: "for",
    theme: "街の衰え",
    summary:
      "人口や子どもが減っていくなかで、心配すべきなのは街が変わることより、街が衰えることだ、という若い世代の声。",
    quote:
      "人口減少や子どもの減少が進んでおり、本当に危惧すべきなのは街の変化ではなく、街の衰退だと思う。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.exchange3.label} 13〜14ページ`,
    sourceUrl: SOURCES.exchange3.url,
  },
  {
    id: "for-shops",
    side: "for",
    theme: "買い物の便利さ",
    summary:
      "個性的な店は多いが、暮らしに要る店が足りず、仙川などへ行かないと生活が成り立たない、という声。",
    quote:
      "千歳烏山は個性的なお店が多くある一方、チェーン店を排除してきた結果、仙川などに行かなければ生活が成立しない現実があり",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 85ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "for-cap",
    side: "for",
    theme: "高さの上限の意味",
    summary:
      "いまの決まりでは、駅前の商業地域に高さの上限がない。140mは「これより高い建物が建たないようにする」ための上限だ、と区は説明している。",
    quote:
      "現在、商業地域において高さ制限はない。今回は、建築計画を制限するため140m以上の建物が建たないように高さ制限を設定している。",
    kind: "ward_explanation",
    sourceLabel: `${SOURCES.planBriefingQa.label} 1ページ`,
    sourceUrl: SOURCES.planBriefingQa.url,
  },
  {
    id: "for-slim",
    side: "for",
    theme: "細く高い形と影",
    summary:
      "区は、細く高い形と、高さ80m程度の低く太い形を見比べた。細く高いほうが空が開けて圧迫感が軽く、影は遠くまで届くが、同じ場所にとどまる時間は短い、と説明している。",
    kind: "ward_explanation",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "for-early",
    side: "for",
    theme: "早くから協力した人",
    summary:
      "早くから用地の買収に応じてきた人の思いを大事にして、手続きを着実に進めてほしい、という声。",
    quote:
      "早期に用地買収に応じてこられた関係者の思いを尊重し、これまでのご協力が確実に事業化へ結びつくよう、今後の手続きが円滑かつ着実に進むことを望みます。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
];

const AGAINST_MATERIALS: readonly Material[] = [
  {
    id: "against-warmth",
    side: "against",
    theme: "烏山らしさ",
    summary:
      "小さな店が多くて、人の体温を感じられる。それが千歳烏山の魅力だ、という声。",
    quote:
      "小さな商店が多く、人の体温を感じられるまち。それが千歳烏山の魅力であると多くの住民は感じている。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 2ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "against-sky",
    side: "against",
    theme: "広い空と街並み",
    summary:
      "低い住宅と商店街がつくる、ほっとする街並みと広い空が千歳烏山の魅力だ、という声。",
    quote:
      "千歳烏山の魅力である低層住宅と商店街が織りなす、ほっとする街並みやコミュニティ、広い空",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 44ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "against-shadow",
    side: "against",
    theme: "日影とビル風",
    summary:
      "日影やビル風で、まわりに住む人の安全や快適さが損なわれ、住む環境や歩く環境が悪くなるのが心配だ、という声。",
    quote:
      "日影やビル風の影響により、周辺住民の安全性、快適性が損なわれ、住環境や歩行環境の悪化が懸念される",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 43ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "against-rush",
    side: "against",
    theme: "朝の電車",
    summary: "住む人が増えれば、朝のラッシュはもっと混む、という声。",
    quote:
      "朝のラッシュ、タワマンに居住する方が増えればラッシュは更に混むでしょう。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 2ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "against-school",
    side: "against",
    theme: "学校と保育園",
    summary:
      "たくさんの住まいが一度にできれば、学校や保育園に影響が出るかもしれない、という声。",
    quote:
      "本計画によって大規模な住宅供給が実現すれば、学校・保育園等への影響が発生する可能性があります。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "against-rent",
    side: "against",
    theme: "店を借りて営む人",
    summary:
      "新しい建物の1階で店をやりたいと手を上げたらできるのか、家賃はいくらになるのか。店を借りて営む人が、早く知りたいと尋ねた。",
    quote:
      "ここで店を1階の一等地でやりたいと手を上げたらできるんですか。家賃はどのぐらいになるのか。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.draftBriefingQa.label} 5ページ`,
    sourceUrl: SOURCES.draftBriefingQa.url,
  },
  {
    id: "against-owner-income",
    side: "against",
    theme: "地権者の暮らしの土台",
    summary:
      "自宅ビルの家賃収入と住まいで暮らしを立てているので、同じだけの収入と住まいが補償されないなら賛成できない、という地権者の声。",
    quote:
      "自宅ビルの家賃収入と居住スペースが生活基盤であるため、同等の収入と住居が補償されない限り、この計画には賛成できない。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 70ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "against-maintenance",
    side: "against",
    theme: "将来の修繕と解体",
    summary:
      "とても高い建物は、将来の手入れや取り壊しのときの問題が大きすぎる、という声。",
    quote: "超高層は将来のメンテナンスや解体においても問題が大きすぎる。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "against-process",
    side: "against",
    theme: "知らないまま進む",
    summary:
      "駅前に大きな建物が建つのに、多くの住民が知らないまま手続きが進んでいる、という声。",
    quote:
      "駅前にキャロットタワー並みの大きな建物が建つ。多くの住民が知らないまま手続きが進んでいる。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "against-ten-floors",
    side: "against",
    theme: "低い建物なら",
    summary:
      "高層マンションは要らないが、10階建てくらいなら受け入れる、という声。",
    quote: "千歳烏山に高層マンションは要らない。10階建て程度ならば受け入れる。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 53ページ`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
  {
    id: "against-options",
    side: "against",
    theme: "ほかの高さを選べない",
    summary:
      "80m、100m、120mなど「いろいろな計画があってしかり」なのに、住民がほかの高さを選ぶ余地がない、という議員の指摘。",
    kind: "council_statement",
    sourceLabel:
      "世田谷区議会 都市整備常任委員会（2026年9月24日）、岡川大記議員の発言",
  },
  {
    id: "against-no-need",
    side: "against",
    theme: "景観",
    summary:
      "千歳烏山に140mのタワーマンションは必要ない。街の景観が壊れる、という声。",
    quote:
      "千歳烏山に140メートルのタワーマンションは必要ありません。町の景観が壊れます。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 2ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
];

const NEUTRAL_MATERIALS: readonly Material[] = [
  {
    id: "plan-outline",
    side: "neutral",
    theme: "計画の中身",
    summary:
      "駅前広場の南側に、店・事務所・住まいの入る再開発ビルを建てる計画。高さの上限は140m、延べ面積は約88,600㎡。住まいは約600戸と区は説明しているが、まだ決まった数ではない。",
    kind: "plan_fact",
    sourceLabel: `${SOURCES.council131.label}、${SOURCES.draftBriefingQa.label}`,
    sourceUrl: SOURCES.council131.url,
  },
  {
    id: "status",
    side: "neutral",
    theme: "いまの段階",
    summary:
      "まだ決まっていない。区は2026年11月4日の都市計画審議会で、予定していた諮問を報告に切り替えた。諮問は2027年1月18日、決定と告示は2027年2月の予定だとしている。",
    kind: "ward_explanation",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "opinions-count",
    side: "neutral",
    theme: "意見書の数",
    summary:
      "2026年9月の意見書は、4つの都市計画の案に合わせて約1,230通（速報）。区は、意見書は賛成・反対の件数で議論するものではないと説明している。",
    kind: "ward_explanation",
    sourceLabel: SOURCES.opinions2026Sep.label,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "ratio-of-opinions",
    side: "neutral",
    theme: "意見書の論点の割合",
    summary:
      "区が意見書を論点で分けたところ、計画の内容への反対・懸念が約8割、事業のリスクへの懸念が約5割、説明や合意づくりの不足が約3割、駅前広場・防災・街の活性化への期待が約1割だった。1通に複数の論点が入るので、合計は10割を超える。",
    kind: "ward_explanation",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "wind-forecast",
    side: "neutral",
    theme: "風の予測",
    summary:
      "駅前通りのある地点で、年平均にあたる風速は、建設前の秒速0.5mから建設後は1.9mになる予測。高さ8mの植え込みで対策すると1.7mになり、低い建物と中くらいの建物が並ぶ街に相当する風の環境になる、と計画する側は予測している。",
    kind: "forecast",
    sourceLabel: `${SOURCES.draftBriefing.label} 35〜36ページ、再開発準備組合の検討`,
    sourceUrl: SOURCES.draftBriefing.url,
  },
  {
    id: "pedestrian-forecast",
    side: "neutral",
    theme: "人通りの予測",
    summary:
      "駅前通りを歩く人は、平日24時間でいまの約14,300人から、約28,500人になる予測。歩道状の空地をつくるので、歩く速さや追い抜きに制約のない歩く空間は保てる、と計画する側は確かめている。",
    kind: "forecast",
    sourceLabel: `${SOURCES.draftBriefing.label} 32ページ、再開発準備組合の検討`,
    sourceUrl: SOURCES.draftBriefing.url,
  },
  {
    id: "school-unknown",
    side: "neutral",
    theme: "学校への影響の見通し",
    summary:
      "区は、住まいの数は都市計画が決まったあとの事業計画で明らかにし、教育委員会や保育の担当と共有すると説明している。約600戸で子どもや電車の混雑がどれだけ増えるかの見込みは、区の資料では見つかっていない。",
    kind: "ward_explanation",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "cost-later",
    side: "neutral",
    theme: "事業費",
    summary:
      "総事業費は、都市計画が決まったあとに、準備組合が事業計画をつくるなかで定める、と説明されている。",
    quote:
      "総事業費については、都市計画決定後、準備組合が事業計画等を作成する中で定めていきます。",
    kind: "ward_explanation",
    sourceLabel: `${SOURCES.draftBriefingQa.label} 17ページ`,
    sourceUrl: SOURCES.draftBriefingQa.url,
  },
  {
    id: "subsidy-deadline",
    side: "neutral",
    theme: "補助金と時期",
    summary:
      "区は、今年度中に都市計画が決まったものは国の補助金の対象になる、と答えている。",
    quote:
      "今年度中に都市計画決定がなされたものについては、補助金の対象となります",
    kind: "ward_explanation",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "design-later",
    side: "neutral",
    theme: "設計はこれから",
    summary:
      "いまの都市計画で決めるのは、広場、壁の位置、高さの上限140mといった大きな枠組み。建物の計画は、決定のあとの設計で検討する、と区は説明している。区は、決まった場合には、設計に向けて意見を聞くワークショップなどを開きたいとも述べている。",
    kind: "ward_explanation",
    sourceLabel: `${SOURCES.council132.label}、都市整備常任委員会（2026年5月27日）`,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "low-tradeoff",
    side: "neutral",
    theme: "低くしたときに変わること",
    summary:
      "区は2026年4月の審議会で、高さを低く抑えすぎると、割増しされる容積率200%が使えなくなると説明した。大庭正明議員は9月17日の本会議で、これを事業に協力する会社の立場に立った説明だと批判した。",
    kind: "council_statement",
    sourceLabel: "世田谷区議会 本会議（2026年9月17日）での質問と答弁",
  },
  {
    id: "risk-compare",
    side: "neutral",
    theme: "事業のリスクの比較",
    summary:
      "区が示した2つの形の見比べは街並みと景観だけで、事業のリスクの比較がない、と審議会の委員が指摘した。",
    kind: "council_statement",
    sourceLabel: SOURCES.council132.label,
    sourceUrl: SOURCES.council132.url,
  },
  {
    id: "disclose-before",
    side: "neutral",
    theme: "決める前に示す",
    summary:
      "中山みずほ議員は、事業費や暮らしへのリスクを都市計画決定の前に示すよう求めた。区長は、できる限り事業の全体像を示していくことは重要だと考え、努力したいと答えた。",
    kind: "council_statement",
    sourceLabel: "世田谷区議会 本会議（2026年6月11日）での質問と答弁",
    billId: "80a4ae1b-7b01-4ea2-9b2a-87d46975ca0e",
  },
  {
    id: "reflect-visible",
    side: "neutral",
    theme: "声の反映を見える形に",
    summary:
      "住民の意見を続けて聞き、どう反映したかが見える仕組みをつくってほしい、という声。",
    quote:
      "地域住民の意見を継続的に把握し、その内容をどのように反映したのかを可視化する仕組みを設けてください。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "coexist-shops",
    side: "neutral",
    theme: "商店街と一緒に",
    summary:
      "いまの商店街や、歩く人が主役の路地の文化を残しながら進めるべきだ、という声。",
    quote:
      "既存商店街の存続や歩行者主体の路地文化の保全と共存する形で推進すべきです。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 2ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "room-to-reconsider",
    side: "neutral",
    theme: "見直す余地",
    summary:
      "住民との対話の結果によっては、規模や高さ、建物の使い方を見直す余地を残してほしい、という声。",
    quote:
      "住民との対話の結果によっては、規模、高さ、用途構成等について再検討する余地を残してください。",
    kind: "resident_voice",
    sourceLabel: `${SOURCES.opinions2026Sep.label} 3ページ`,
    sourceUrl: SOURCES.opinions2026Sep.url,
  },
  {
    id: "rent-undecided",
    side: "neutral",
    theme: "店の家賃はこれから",
    summary:
      "店の家賃などの細かい条件は、これから準備組合が検討を進めるなかで決まる、と区は意見書への見解で答えている。",
    quote:
      "ご指摘の店舗家賃等の詳細につきましては、今後、再開発準備組合による検討の熟度を高める中で決められることになります",
    kind: "ward_explanation",
    sourceLabel: `${SOURCES.opinions2026Jan.label} 84ページ、区の見解`,
    sourceUrl: SOURCES.opinions2026Jan.url,
  },
];

const REASONS: readonly StanceReason[] = [
  {
    id: "for-reason-walk",
    side: "for",
    label: "歩道や広場が広くなる",
    counterMaterialIds: ["against-shadow", "wind-forecast"],
  },
  {
    id: "for-reason-safety",
    side: "for",
    label: "古い建物が減り、災害に強くなる",
    counterMaterialIds: ["against-maintenance", "cost-later"],
  },
  {
    id: "for-reason-vitality",
    side: "for",
    label: "街がにぎわい、衰えにくくなる",
    counterMaterialIds: ["against-warmth", "against-rent"],
  },
  {
    id: "for-reason-owners",
    side: "for",
    label: "地権者が駅前で暮らしを続けられる",
    counterMaterialIds: ["against-owner-income", "against-rent"],
  },
  {
    id: "for-reason-process",
    side: "for",
    label: "長く話し合ってきた計画だから",
    counterMaterialIds: ["against-process", "against-options"],
  },
  {
    id: "against-reason-sky",
    side: "against",
    label: "空や街並みが変わってしまう",
    counterMaterialIds: ["for-cap", "for-slim"],
  },
  {
    id: "against-reason-wind",
    side: "against",
    label: "日影やビル風が心配",
    counterMaterialIds: ["for-slim", "wind-forecast"],
  },
  {
    id: "against-reason-crowd",
    side: "against",
    label: "電車や学校がもっと混む",
    counterMaterialIds: ["pedestrian-forecast", "school-unknown"],
  },
  {
    id: "against-reason-shops",
    side: "against",
    label: "個人の店が続けられるか心配",
    counterMaterialIds: ["for-live-on", "for-shops"],
  },
  {
    id: "against-reason-future",
    side: "against",
    label: "将来の修繕や税金が心配",
    counterMaterialIds: ["for-old-buildings", "for-decline"],
  },
  {
    id: "against-reason-process",
    side: "against",
    label: "説明や話し合いが足りない",
    counterMaterialIds: ["for-live-on", "for-early"],
  },
];

const SEEDS: readonly BridgeSeed[] = [
  {
    id: "seed-compare-heights",
    icon: "compare",
    title: "高さのちがう案を並べて、見比べてから決める",
    detail:
      "80m・100m・120mなどの案を並べ、影・風・広場の広さと、事業として成り立つかを同じ表で比べる。高さの上限は、そのうえで決める。",
    keepsFor: "再開発そのものは止めずに、必要な高さを数字で説明できる。",
    keepsAgainst: "140mのほかに選べる高さがあるかを、住民が確かめられる。",
    openIssue:
      "比べるには時間がかかる。区は、今年度中に都市計画が決まれば国の補助金の対象になると答えていて、時期との兼ね合いが残る。",
    materialIds: [
      "against-options",
      "for-slim",
      "risk-compare",
      "subsidy-deadline",
    ],
  },
  {
    id: "seed-disclose-first",
    icon: "money",
    title: "決める前に、お金と暮らしへの影響の見通しを示す",
    detail:
      "事業費、将来の修繕の負担、学校や電車への影響について、分かっている範囲の見通しを、都市計画を決める前に示す。",
    keepsFor: "計画の中身を知ってもらったうえで、納得して進められる。",
    keepsAgainst: "分からないまま決まってしまう不安が減る。",
    openIssue:
      "総事業費は、都市計画が決まったあとに準備組合が定めると説明されている。決める前に出せる数字には限りがある。",
    materialIds: ["disclose-before", "cost-later", "school-unknown"],
  },
  {
    id: "seed-shops-condition",
    icon: "shop",
    title: "低層部に、いまの個人の店が続けられる条件をつける",
    detail:
      "家賃や区画の広さなど、いま駅前で店を営む人が戻れる条件を、設計に入る前に話し合って決める。",
    keepsFor: "新しい建物で商売を続ける、という再開発のねらいに合う。",
    keepsAgainst: "小さな店が多い烏山らしさを、建物の足元に残せる。",
    openIssue:
      "店の家賃などの細かい条件は、これから準備組合が検討する段階で、まだ示されていない。",
    materialIds: ["against-rent", "coexist-shops", "rent-undecided"],
  },
  {
    id: "seed-wind-shadow",
    icon: "wind",
    title: "風と影への対策を、設計の条件として先に約束する",
    detail:
      "風を防ぐ植え込みや低層部の形など、風と影をやわらげる対策を、建物の設計に入る前の条件にする。",
    keepsFor: "高さと広場は、いまの計画のまま進められる。",
    keepsAgainst: "歩きにくさや日当たりの心配に、具体的な手当てがつく。",
    openIssue:
      "対策後の風の数字は、計画する側の予測。影そのものは、対策でなくすことはできない。",
    materialIds: ["wind-forecast", "for-slim", "against-shadow"],
  },
  {
    id: "seed-keep-talking",
    icon: "talk",
    title: "決まったあとも、設計に住民の声を入れる場を続ける",
    detail:
      "建物の中身を決める設計の段階で、住民が意見を言える場を続ける。出た意見をどう反映したかも、見える形で示す。",
    keepsFor: "都市計画の手続きは止めずに進められる。",
    keepsAgainst: "決まって終わりにならず、声がどう使われたかを確かめられる。",
    openIssue: "この案では、高さの上限140mはそのまま決まる。",
    materialIds: ["design-later", "reflect-visible"],
  },
  {
    id: "seed-lower",
    icon: "lower",
    title: "高さを下げ、そのぶん建物の規模が変わることは受け入れる",
    detail:
      "たとえば10階建てくらいまで下げる。かわりに、容積率の割増しが使えなくなり、住まいの数や広場の取り方が変わることは受け入れる。",
    keepsFor: "駅前の整備と建て替えそのものは進められる。",
    keepsAgainst: "空と街並みへの影響が小さくなる。",
    openIssue:
      "区は、低く抑えすぎると割増し分の容積率200%が使えなくなると説明している。低くした場合に事業として成り立つかの比較は、まだ示されていない。",
    materialIds: ["against-ten-floors", "low-tradeoff", "risk-compare"],
  },
];

export const CHITOSE_KARASUYAMA_TOPIC: DialogueTopic = {
  slug: "chitose-karasuyama-140m-2026",
  title: "千歳烏山駅前の140mの計画",
  question: "千歳烏山駅前に、高さの上限140mの再開発ビルを建てる、いまの計画。",
  premise: [
    {
      icon: "height",
      label: "高さの上限",
      value: "140m",
      text: "駅前広場の南側に、店・事務所・住まいの入る再開発ビルを建てる計画です。高さの上限は140mです。",
      materialId: "plan-outline",
    },
    {
      icon: "homes",
      label: "住まいの数",
      value: "約600戸",
      note: "区の説明",
      text: "住まいは約600戸と区は説明しています。まだ決まった数ではありません。",
      materialId: "plan-outline",
    },
    {
      icon: "walk",
      label: "歩ける幅",
      value: "3.5m→5.5m",
      note: "区が説明する計画",
      text: "駅前通りの歩道は、いま3.5mです。建物の側に2mの空地を足して、合わせて5.5mにする計画だと、区は説明しています。",
      materialId: "for-sidewalk",
    },
    {
      icon: "wind",
      label: "風の予測",
      value: "秒速0.5m→1.9m",
      note: "対策すると1.7m",
      text: "駅前通りのある地点の、年平均にあたる風速は、建設前の秒速0.5mから、建設後は1.9mになる予測です。高さ8mの植え込みで対策すると1.7mになり、低い建物と中くらいの建物が並ぶ街に相当する風の環境になる、と計画する側は予測しています。",
      materialId: "wind-forecast",
    },
  ],
  // 決定・告示されたら、statusNote と一緒に差し替える。
  status: {
    text: "まだ決まっていません。区は、2027年2月に決定・告示する予定だとしています。",
    materialId: "status",
  },
  statusNote: "2026年11月29日の時点で確かめた内容です。",
  balanceNote: {
    text: "この対話では、賛成する側と反対する側の声を同じくらいの数だけ用意したので、区に届いた意見の割合とは違って見えます。実際の割合は、区が審議会で示した整理をそのまま下に載せました。",
    materialId: "ratio-of-opinions",
  },
  stanceLabels: {
    for: "賛成",
    lean_for: "どちらかといえば賛成",
    lean_against: "どちらかといえば反対",
    against: "反対",
  },
  sides: {
    for: {
      label: "賛成",
      counterpartName: "賛成役のAI",
      coreValue: "駅前で続ける暮らしと商売、安心して歩ける道、衰えない街",
      openingClaim:
        "安心して歩ける駅前と、衰えない街のために、この計画は要ると考えます。",
    },
    against: {
      label: "反対",
      counterpartName: "反対役のAI",
      coreValue: "広い空と商店街の雰囲気、日当たりと風、決める前の十分な説明",
      openingClaim:
        "高さ140mまで建てられる計画は、広い空と商店街の雰囲気を変えてしまうと考えます。",
    },
  },
  reasons: REASONS,
  materials: [...FOR_MATERIALS, ...AGAINST_MATERIALS, ...NEUTRAL_MATERIALS],
  seeds: SEEDS,
  exits: [
    {
      label: "世田谷区：千歳烏山駅前広場南側地区の都市計画について",
      url: "https://www.city.setagaya.lg.jp/03683/26896.html",
    },
    {
      label: "世田谷区都市計画審議会（資料と議事録）",
      url: "https://www.city.setagaya.lg.jp/02008/3676.html",
    },
  ],
  relatedBills: [
    {
      label: "千歳烏山駅前の再開発に住民の声は反映される？",
      billId: "4748f8c3-9940-4fd4-a6b7-bd28f48097d5",
    },
    {
      label: "千歳烏山駅前再開発の費用と暮らしのリスクを決定前に示せるか",
      billId: "80a4ae1b-7b01-4ea2-9b2a-87d46975ca0e",
    },
    {
      label: "千歳烏山の再開発、地権者の願いは？",
      billId: "1b5cfec5-cab2-4eb1-b826-4020eb0acff7",
    },
  ],
};
