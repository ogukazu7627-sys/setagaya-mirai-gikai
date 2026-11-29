import { describe, expect, it } from "vitest";
import { createKnowledge, retrieve } from "../shared/knowledge";
import { tokenize } from "../shared/search";
import { type Passage, SOURCE_KINDS } from "../shared/types";
import passages1 from "./data/passages-1.json";
import passages2 from "./data/passages-2.json";
import { KOMAZAWA_SEARCH, KOMAZAWA_TOPIC as topic } from "./topic";

const passages = [...passages1, ...passages2] as Passage[];
const knowledge = createKnowledge(topic, passages, KOMAZAWA_SEARCH);
const OFFICIAL = /^https:\/\/www\.city\.setagaya\.lg\.jp\//;

describe("駒沢一丁目1番地区の資料", () => {
  it("資料と箇所の id が重複していない", () => {
    const docIds = topic.documents.map((doc) => doc.id);
    expect(new Set(docIds).size).toBe(docIds.length);
    const passageIds = passages.map((passage) => passage.id);
    expect(new Set(passageIds).size).toBe(passageIds.length);
  });

  it("資料へのリンクは、区の公式サイトだけを指す", () => {
    expect(topic.officialPage.url).toMatch(OFFICIAL);
    for (const doc of topic.documents) {
      expect(doc.url, doc.id).toMatch(OFFICIAL);
      expect(doc.pageUrl, doc.id).toMatch(OFFICIAL);
      expect(SOURCE_KINDS, doc.id).toContain(doc.kind);
    }
  });

  it("どの資料にも箇所があり、どの箇所も一覧にある資料のものである", () => {
    const docIds = new Set(topic.documents.map((doc) => doc.id));
    const used = new Set(passages.map((passage) => passage.docId));
    for (const doc of topic.documents)
      expect(used.has(doc.id), `${doc.id} に箇所が無い`).toBe(true);
    for (const passage of passages)
      expect(docIds.has(passage.docId), passage.id).toBe(true);
  });

  it("箇所のページ番号は、その資料のページ数におさまる", () => {
    const pages = new Map(topic.documents.map((doc) => [doc.id, doc.pages]));
    for (const passage of passages) {
      expect(passage.page, passage.id).toBeGreaterThanOrEqual(1);
      expect(passage.page, passage.id).toBeLessThanOrEqual(
        pages.get(passage.docId) ?? 0
      );
    }
  });

  it("箇所は、AIに渡せる長さにおさまっている", () => {
    for (const passage of passages) {
      expect(passage.text.length, passage.id).toBeGreaterThan(0);
      expect(passage.text.length, passage.id).toBeLessThanOrEqual(700);
    }
  });

  it("文字に起こすときに落ちやすい字や、読み取りの印が残っていない", () => {
    for (const passage of passages) {
      expect(passage.text, passage.id).not.toMatch(/[￼�]/);
      expect(passage.text, passage.id).not.toMatch(/[０-９Ａ-Ｚａ-ｚ]/);
    }
  });

  it("必ず渡す箇所が、すべて実在する", () => {
    for (const pin of KOMAZAWA_SEARCH.pinnedPassageIds)
      expect(
        passages.some(
          (passage) => passage.id === pin || passage.id.startsWith(`${pin}-`)
        ),
        pin
      ).toBe(true);
    // 多すぎると、どの質問でもAIに渡す文が長くなる。
    const length = knowledge.pinned.reduce(
      (sum, passage) => sum + passage.text.length,
      0
    );
    expect(length).toBeLessThan(6000);
  });

  it("言いかえで足す言葉は、資料に実際に出てくる", () => {
    const known = new Set(
      passages.flatMap((passage) =>
        tokenize(`${passage.context}\n${passage.text}`)
      )
    );
    for (const synonym of KOMAZAWA_SEARCH.synonyms)
      for (const word of synonym.add.split(" "))
        for (const token of tokenize(word))
          expect(known.has(token), `${word}（${token}）`).toBe(true);
  });

  it("質問の例には、どれも近い箇所が見つかる", () => {
    for (const suggestion of topic.suggestions)
      expect(
        retrieve(knowledge, suggestion, []).nearest.length,
        suggestion
      ).toBeGreaterThanOrEqual(5);
  });

  it("高さの質問では、高さの数字が書かれた箇所を探し当てる（必ず渡す箇所とは別に）", () => {
    const { nearest } = retrieve(
      knowledge,
      "高さの制限は何mになる案ですか",
      []
    );
    expect(
      nearest.some(
        (passage) =>
          passage.text.includes("25m") && passage.text.includes("10m")
      )
    ).toBe(true);
  });

  it("資料に出てくる名前を聞かれたら、その名前が書かれた箇所を探し当てる", () => {
    const { nearest } = retrieve(
      knowledge,
      "深沢ハウスみたいな大きなマンションになるのですか？",
      []
    );
    expect(nearest.some((passage) => passage.text.includes("深沢ハウス"))).toBe(
      true
    );
  });

  it("所有者が説明した建物の規模は、どの質問にも渡る", () => {
    expect(
      knowledge.pinned.some((passage) =>
        passage.text.includes("住戸数は400戸程度")
      )
    ).toBe(true);
  });

  it("問合せ先は、区のページに書かれている番号と同じ", () => {
    const official = passages
      .filter((passage) => passage.docId === "w18122")
      .map((passage) => passage.text)
      .join("\n");
    for (const contact of topic.contacts)
      expect(official, contact.name).toContain(contact.phone);
  });

  it("「いまの動き」に書いた日付や時期は、資料にある", () => {
    const all = passages.map((passage) => passage.text).join("\n");
    expect(all).toContain("令和8年11月30日(月曜日)まで受け付けています");
    expect(all).toContain("令和8年度中に地区計画等の内容を整理する予定です");
    expect(all).toContain("第6回は、2月ごろの開催を予定しています");
  });

  it("「いまの動き」を出さなくなる日は、本文に書いた期限の日と同じ", () => {
    for (const item of topic.status) {
      if (!item.until) continue;
      const [year, month, day] = item.until.split("-").map(Number);
      expect(item.body, item.label).toContain(
        `令和${year - 2018}年${month}月${day}日`
      );
    }
  });

  it("言いかえのきっかけの言葉は2字以上（「影響」「電車」などを巻きこまない）", () => {
    for (const synonym of KOMAZAWA_SEARCH.synonyms)
      for (const word of synonym.when)
        if (!["緑", "池"].includes(word))
          expect(word.length, word).toBeGreaterThanOrEqual(2);
  });
});
