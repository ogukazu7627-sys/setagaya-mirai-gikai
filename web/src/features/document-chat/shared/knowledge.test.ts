import { describe, expect, it } from "vitest";
import { createKnowledge, retrieve, retrieveAgain } from "./knowledge";
import { testDocument, testPassage } from "./test-helpers";
import type { DocumentChatTopic } from "./types";

const topic: DocumentChatTopic = {
  slug: "test",
  title: "テストの事案",
  subject: "テストの事案",
  lead: "",
  asOf: "2026-11-29",
  officialPage: { label: "", url: "https://example.com/", updated: "" },
  status: [],
  suggestions: [],
  contacts: [],
  documents: [testDocument({ id: "d1" })],
};

const passages = [
  testPassage({ id: "d1-p1-1", text: "この地区の街づくりの概要です。" }),
  testPassage({ id: "d1-p1-2", text: "問合せ先は街づくり課です。" }),
  testPassage({ id: "d1-p2", text: "高さの最高限度は25mとする案です。" }),
  testPassage({ id: "d1-p3", text: "公園を新しく設ける案です。" }),
  testPassage({ id: "d1-p4", text: "集合住宅地区の住戸数は400戸程度です。" }),
  testPassage({ id: "d1-p10", text: "駐車台数は400台程度を想定しています。" }),
];

const knowledge = createKnowledge(topic, passages, {
  pinnedPassageIds: ["d1-p1"],
  synonyms: [{ when: ["マンション"], add: "集合住宅地区 住戸数" }],
});

describe("createKnowledge", () => {
  it("必ず渡す箇所を、id の頭（ページ単位）で選ぶ", () => {
    expect(knowledge.pinned.map((passage) => passage.id)).toEqual([
      "d1-p1-1",
      "d1-p1-2",
    ]);
  });

  it("「d1-p1」の指定で「d1-p10」を巻きこまない", () => {
    expect(knowledge.pinned.map((passage) => passage.id)).not.toContain(
      "d1-p10"
    );
  });
});

describe("createKnowledge（表の見出し）", () => {
  const row = "地区の区分 | 旧林愛作邸地区 | 集合住宅地区";
  const withTable = createKnowledge(topic, passages, {
    pinnedPassageIds: ["d1-p1"],
    synonyms: [],
    tableHeaders: [{ row, passageIds: ["d1-p1-2", "d1-p2"] }],
  });

  it("必ず渡す箇所に、設定の見出しの行を付ける", () => {
    expect(
      withTable.pinned.map((passage) => passage.tableHeaders ?? [])
    ).toEqual([[], [row]]);
  });

  it("探して見つけた箇所にも、見出しの行が付いている", () => {
    const found = retrieve(withTable, "高さの最高限度は何mですか", []);
    expect(found.nearest[0].id).toBe("d1-p2");
    expect(found.nearest[0].tableHeaders).toEqual([row]);
  });
});

describe("retrieve", () => {
  it("必ず渡す箇所に、質問に近い箇所を足して返す", () => {
    const found = retrieve(knowledge, "公園はできますか", []);
    expect(found.nearest[0].id).toBe("d1-p3");
    expect(found.provided.slice(0, 2).map((passage) => passage.id)).toEqual([
      "d1-p1-1",
      "d1-p1-2",
    ]);
    expect(found.provided).toContain(found.nearest[0]);
  });

  it("必ず渡す箇所は、近い箇所のほうには重ねて入れない", () => {
    const found = retrieve(knowledge, "街づくりの概要と問合せ先", []);
    expect(found.nearest.map((passage) => passage.id)).not.toContain("d1-p1-1");
  });

  it("質問の言葉を、資料の言い方でも探す", () => {
    const found = retrieve(knowledge, "マンションはどのくらい？", []);
    expect(found.nearest[0].id).toBe("d1-p4");
  });

  it("続きの質問では、直前の質問の言葉も弱く使う", () => {
    const found = retrieve(knowledge, "それはなぜ？", [
      { role: "user", text: "公園はできますか" },
      { role: "assistant", text: "公園を新しく設ける案です。" },
    ]);
    expect(found.nearest[0]?.id).toBe("d1-p3");
  });
});

describe("retrieve（めずらしい言葉と、やりとりの扱い）", () => {
  it("質問の中のめずらしい言葉がそのまま出てくる箇所を、先に並べる", () => {
    const found = retrieve(knowledge, "住戸数と公園について", []);
    expect(found.nearest[0].id).toBe("d1-p4");
    expect(found.nearest.map((passage) => passage.id)).toContain("d1-p3");
  });

  it("前の質問のめずらしい言葉は、先頭に並べない（話題が変わったあとに、前の話題の箇所を先に見せないため）", () => {
    const found = retrieve(knowledge, "公園はできますか", [
      { role: "user", text: "住戸数は何戸ですか" },
    ]);
    expect(found.nearest[0].id).toBe("d1-p3");
  });

  it("やりとりにAIの答えしか無ければ、質問の言葉だけで探す", () => {
    const alone = retrieve(knowledge, "公園", []);
    const withAssistant = retrieve(knowledge, "公園", [
      { role: "assistant", text: "駐車台数は400台程度です。" },
    ]);
    expect(withAssistant.nearest).toEqual(alone.nearest);
  });
});

describe("createKnowledge（箇所の id がそのまま指定されたとき）", () => {
  it("枝番の無い id も、必ず渡す箇所として選ぶ", () => {
    const pinnedWhole = createKnowledge(topic, passages, {
      pinnedPassageIds: ["d1-p2"],
      synonyms: [],
    });
    expect(pinnedWhole.pinned.map((passage) => passage.id)).toEqual(["d1-p2"]);
  });
});

describe("retrieveAgain", () => {
  it("AIが出した言葉で探した箇所を足し、1回めの箇所も残す", () => {
    const first = retrieve(knowledge, "公園", []);
    const again = retrieveAgain(knowledge, first, ["駐車台数"]);
    expect(again.nearest[0].id).toBe("d1-p10");
    expect(again.nearest.map((passage) => passage.id)).toContain("d1-p3");
    expect(again.provided.slice(0, 2)).toEqual(knowledge.pinned);
  });

  it("探す言葉は3つまで（4つめ以降は使わない）", () => {
    const first = retrieve(knowledge, "公園", []);
    const again = retrieveAgain(knowledge, first, [
      "",
      "あいうえお",
      "かきくけこ",
      "さしすせそ",
      "駐車台数",
    ]);
    expect(again.nearest.map((passage) => passage.id)).not.toContain("d1-p10");
  });

  it("長すぎる言葉は、頭の80字だけを使う", () => {
    const first = retrieve(knowledge, "公園", []);
    const again = retrieveAgain(knowledge, first, [
      `${"あ".repeat(80)}駐車台数`,
    ]);
    expect(again.nearest.map((passage) => passage.id)).not.toContain("d1-p10");
  });

  it("渡す順は、必ず渡す箇所 → 探し直して見つけた箇所 → 1回めの箇所", () => {
    const first = retrieve(knowledge, "公園", []);
    const again = retrieveAgain(knowledge, first, ["駐車台数"]);
    expect(again.provided.map((passage) => passage.id)).toEqual([
      "d1-p1-1",
      "d1-p1-2",
      "d1-p10",
      "d1-p3",
    ]);
  });

  it("1回めの箇所と同じ箇所を、重ねて足さない", () => {
    const first = retrieve(knowledge, "公園", []);
    const again = retrieveAgain(knowledge, first, ["公園"]);
    const ids = again.provided.map((passage) => passage.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
