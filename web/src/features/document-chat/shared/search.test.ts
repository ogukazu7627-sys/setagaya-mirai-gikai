import { describe, expect, it } from "vitest";
import {
  buildSearchIndex,
  expandQueries,
  findExactTermPassages,
  searchPassages,
  tokenize,
} from "./search";
import { testDocument, testPassage } from "./test-helpers";

describe("tokenize", () => {
  it("かな漢字は2字ずつ、英数字はひとかたまりにする", () => {
    expect(tokenize("高さ制限は25mまで")).toEqual([
      "高さ",
      "さ制",
      "制限",
      "限は",
      "25m",
      "まで",
    ]);
  });

  it("全角の英数字は半角にそろえ、小数点は残す", () => {
    expect(tokenize("２．５ｍ")).toEqual(["2.5m"]);
    expect(tokenize("2.5m。")).toEqual(["2.5m"]);
    expect(tokenize("２５ｍ")).toEqual(["25m"]);
  });

  it("けた区切りのコンマがあっても、数字はひとかたまりにする", () => {
    expect(tokenize("1,000人")).toEqual(tokenize("1000人"));
    expect(tokenize("１，０００人")).toEqual(tokenize("1000人"));
  });

  it("句読点やかっこをまたいだ組は作らない", () => {
    expect(tokenize("道路、公園")).toEqual(["道路", "公園"]);
  });
});

describe("searchPassages", () => {
  const documents = [
    testDocument({ id: "old", sortKey: "2024-07-01" }),
    testDocument({ id: "new", sortKey: "2026-11-15" }),
  ];
  const passages = [
    testPassage({
      id: "old-p1",
      docId: "old",
      text: "建築物等の高さの最高限度は、現在の制限のまま10mとする。",
    }),
    testPassage({
      id: "new-p1",
      docId: "new",
      text: "建築物等の高さの最高限度は、要件に適合する場合は25mとする。",
    }),
    testPassage({
      id: "new-p2",
      docId: "new",
      text: "公園は、旧林愛作邸をより近くから眺められる形状にする。",
    }),
    testPassage({
      id: "new-p3",
      docId: "new",
      text: "高さの最高限度の要件として、壁面の位置の制限を設ける。",
    }),
  ];
  const index = buildSearchIndex(passages, documents);
  const options = { limit: 10, perDocumentLimit: 10 };

  it("質問の言葉に近い箇所を、近い順に返す", () => {
    const found = searchPassages(
      index,
      [{ text: "公園の形はどうなりますか", weight: 1 }],
      options
    );
    expect(found[0].passage.id).toBe("new-p2");
  });

  it("同じくらい近ければ、新しい資料を上にする", () => {
    const found = searchPassages(
      index,
      [{ text: "建築物等の高さの最高限度", weight: 1 }],
      options
    );
    expect(found.map((item) => item.passage.id).slice(0, 2)).toEqual([
      "new-p1",
      "old-p1",
    ]);
  });

  it("ひとつの資料から取る数を、上限でおさえる", () => {
    const found = searchPassages(
      index,
      [{ text: "高さの最高限度", weight: 1 }],
      { limit: 10, perDocumentLimit: 1 }
    );
    expect(found.map((item) => item.passage.docId).sort()).toEqual([
      "new",
      "old",
    ]);
  });

  it("除くように言われた箇所は返さない", () => {
    const found = searchPassages(index, [{ text: "公園", weight: 1 }], {
      ...options,
      exclude: new Set(["new-p2"]),
    });
    expect(found.map((item) => item.passage.id)).not.toContain("new-p2");
  });

  it("資料に無い言葉だけの質問には、何も返さない", () => {
    expect(
      searchPassages(index, [{ text: "ラーメン", weight: 1 }], options)
    ).toEqual([]);
  });

  it("近さが同じ箇所は、渡した順によらず、id の順で返す", () => {
    const same = "公園を新しく設ける案です。";
    const shuffled = buildSearchIndex(
      [
        testPassage({ id: "new-b", docId: "new", text: same }),
        testPassage({ id: "new-a", docId: "new", text: same }),
      ],
      documents
    );
    expect(
      searchPassages(shuffled, [{ text: "公園", weight: 1 }], options).map(
        (item) => item.passage.id
      )
    ).toEqual(["new-a", "new-b"]);
  });

  it("返す数を、全体の上限でおさえる", () => {
    expect(
      searchPassages(index, [{ text: "高さの最高限度", weight: 1 }], {
        limit: 2,
        perDocumentLimit: 10,
      })
    ).toHaveLength(2);
  });

  it("資料が1つだけでも、箇所がひとつも無くても、落ちない", () => {
    const single = buildSearchIndex(
      [testPassage({ id: "old-p1", docId: "old", text: "公園の案です。" })],
      [documents[0]]
    );
    expect(
      searchPassages(single, [{ text: "公園", weight: 1 }], options)
    ).toHaveLength(1);
    expect(
      searchPassages(
        buildSearchIndex([], documents),
        [{ text: "公園", weight: 1 }],
        options
      )
    ).toEqual([]);
  });
});

describe("searchPassages（助詞や語尾の扱い）", () => {
  it("「です」「ます」のような組が合うだけの箇所を、中身の言葉が合う箇所より上にしない", () => {
    const index = buildSearchIndex(
      [
        testPassage({ id: "d1-p1", text: "そうですか。そうなりますか。" }),
        testPassage({
          id: "d1-p2",
          text: "現時点の想定では、住戸数は400戸程度、居住人口は1,000人程度になると見こんでおり、今後の検討で多少の増減はありうると考えています。",
        }),
      ],
      [testDocument()]
    );
    const found = searchPassages(
      index,
      [{ text: "住戸数はどうなりますか", weight: 1 }],
      { limit: 10, perDocumentLimit: 10 }
    );
    expect(found[0].passage.id).toBe("d1-p2");
  });
});

describe("findExactTermPassages", () => {
  const documents = [
    testDocument({ id: "old", sortKey: "2024-10-20" }),
    testDocument({ id: "new", sortKey: "2026-08-03" }),
  ];
  const index = buildSearchIndex(
    [
      testPassage({
        id: "old-p2",
        docId: "old",
        text: "深沢ハウスのように高い建物が建つのは嫌。",
      }),
      testPassage({
        id: "new-p1",
        docId: "new",
        context: "◆住戸数や駐車台数",
        text: "集合住宅の住戸数について聞きたい。",
      }),
      testPassage({
        id: "new-p2",
        docId: "new",
        text: "集合住宅の高さは、25mを上限とする案です。",
      }),
      testPassage({
        id: "new-p3",
        docId: "new",
        text: "深沢ハウスが建築時は高さ制限がなく、適法な状態で建築がされています。",
      }),
    ],
    documents
  );
  const options = { maxPassagesPerTerm: 2, perTermLimit: 3, limit: 6 };

  it("質問の中の名前が、そのまま出てくる箇所を返す（新しい資料が先）", () => {
    expect(
      findExactTermPassages(
        index,
        "深沢ハウスみたいなマンションになるの？",
        options
      ).map((passage) => passage.id)
    ).toEqual(["new-p3", "old-p2"]);
  });

  it("全角・半角や大文字・小文字がちがっても見つける", () => {
    expect(
      findExactTermPassages(index, "２５Ｍになるの？", options).map(
        (passage) => passage.id
      )
    ).toEqual(["new-p2"]);
  });

  it("見出しに出てくる言葉も対象にする", () => {
    expect(
      findExactTermPassages(index, "駐車台数は？", options).map(
        (passage) => passage.id
      )
    ).toEqual(["new-p1"]);
  });

  it("たくさんの箇所に出てくる言葉は、めずらしくないので対象にしない", () => {
    expect(
      findExactTermPassages(index, "集合住宅とは？", {
        ...options,
        maxPassagesPerTerm: 1,
      })
    ).toEqual([]);
  });

  it("資料に出てこない言葉と、除くように言われた箇所は返さない", () => {
    expect(findExactTermPassages(index, "ラーメン", options)).toEqual([]);
    expect(
      findExactTermPassages(index, "深沢ハウス", {
        ...options,
        exclude: new Set(["new-p3"]),
      }).map((passage) => passage.id)
    ).toEqual(["old-p2"]);
  });

  it("ひとつの言葉につき、決まった数までしか返さない（新しい資料が先）", () => {
    expect(
      findExactTermPassages(index, "深沢ハウス", {
        ...options,
        perTermLimit: 1,
      }).map((passage) => passage.id)
    ).toEqual(["new-p3"]);
  });

  it("返す数を、全体の上限でおさえる", () => {
    expect(
      findExactTermPassages(index, "深沢ハウス 駐車台数", {
        ...options,
        limit: 2,
      })
    ).toHaveLength(2);
  });
});

describe("expandQueries", () => {
  const synonyms = [{ when: ["タワマン", "何階"], add: "集合住宅 高さ" }];

  it("質問にその言葉があれば、資料の言い方を弱めに足す", () => {
    expect(
      expandQueries([{ text: "タワマンが建つの？", weight: 1 }], synonyms)
    ).toEqual([
      { text: "タワマンが建つの？", weight: 1 },
      { text: "集合住宅 高さ", weight: 0.8 },
    ]);
  });

  it("きっかけの言葉は、どれか1つがあればよく、全角・半角のちがいは見ない", () => {
    expect(
      expandQueries([{ text: "何階建て？", weight: 1 }], synonyms)
    ).toHaveLength(2);
    expect(
      expandQueries(
        [{ text: "ＲＣ造ですか", weight: 1 }],
        [{ when: ["rc造"], add: "鉄筋コンクリート" }]
      )
    ).toHaveLength(2);
  });

  it("足す言葉の重みは、もとの質問の重みに合わせる", () => {
    expect(
      expandQueries(
        [
          { text: "それはなぜ？", weight: 1 },
          { text: "タワマンが建つの？", weight: 0.5 },
        ],
        synonyms
      ).at(-1)
    ).toEqual({ text: "集合住宅 高さ", weight: 0.4 });
  });

  it("その言葉が無ければ、足さない", () => {
    expect(
      expandQueries([{ text: "公園はどうなる", weight: 1 }], synonyms)
    ).toEqual([{ text: "公園はどうなる", weight: 1 }]);
  });
});
