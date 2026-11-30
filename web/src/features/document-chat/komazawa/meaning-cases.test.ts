import { describe, expect, it } from "vitest";
import { inspectMechanically } from "../shared/resolve-answer";
import { attachTableHeaders } from "../shared/table-quote";
import type { Passage } from "../shared/types";
import passages1 from "./data/passages-1.json";
import passages2 from "./data/passages-2.json";
import { MEANING_CASES } from "./meaning-cases";
import { KOMAZAWA_SEARCH, KOMAZAWA_TOPIC } from "./topic";

// 本番と同じように、表の見出しの行を箇所に付けてから使う。
const passages = new Map(
  attachTableHeaders(
    [...passages1, ...passages2] as Passage[],
    KOMAZAWA_SEARCH.tableHeaders
  ).map((passage) => [passage.id, passage])
);

describe("意味の検査の例（MEANING_CASES）", () => {
  it.each(
    MEANING_CASES.map((item) => [item.label, item] as const)
  )("%s：機械の検査を通って、検査役まで届く", (_, item) => {
    const provided = [
      ...new Set(item.citations.map(({ passageId }) => passageId)),
    ].map((id) => passages.get(id));
    expect(provided).not.toContain(undefined);
    const inspection = inspectMechanically(
      {
        kind: "answer",
        answer: item.answer,
        citations: item.citations,
        searchQueries: [],
      },
      {
        subject: KOMAZAWA_TOPIC.subject,
        question: item.question ?? "",
        provided: provided as Passage[],
        nearest: [],
        documents: KOMAZAWA_TOPIC.documents,
      }
    );
    // 機械の検査で止まる例や、引用が資料と合わない例は、検査役の確かめにならない。
    expect(inspection.problems).toEqual([]);
    expect(inspection.rejectedCitations).toEqual([]);
    expect(inspection.sentences.length).toBeGreaterThan(0);
  });

  it("止まるはずの例と、通るはずの例の両方がある", () => {
    const expects = new Set(MEANING_CASES.map((item) => item.expect));
    expect([...expects].sort()).toEqual(["pass", "stop"]);
  });
});
