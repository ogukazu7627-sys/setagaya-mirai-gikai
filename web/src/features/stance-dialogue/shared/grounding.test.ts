import { describe, expect, it } from "vitest";
import { CHITOSE_KARASUYAMA_TOPIC as topic } from "../chitose-karasuyama/topic";
import {
  extractNumbers,
  findMaterials,
  findUngroundedNumbers,
  keepAllowedSourceIds,
  materialsForSide,
  restatesUserNumberAsRecord,
} from "./grounding";

describe("extractNumbers", () => {
  it("全角の数字と桁区切りをそろえ、単位の1文字と組にして拾う", () => {
    expect(
      extractNumbers("約１，２３０通、高さ１４０ｍ、秒速1.9メートル")
    ).toEqual(["1230通", "140m", "1.9m"]);
  });

  it("後ろがひらがなや句読点なら、数字だけを拾う", () => {
    expect(extractNumbers("上限は140。いまは600と聞いた")).toEqual([
      "140",
      "600",
    ]);
  });

  it("ものを数えるだけの1けたの数字は拾わない", () => {
    expect(extractNumbers("声を1つ、論点を2点、もう3回")).toEqual([]);
  });

  it("英字の単位はひと続きで拾い、mm と m を区別する", () => {
    expect(extractNumbers("幅140mmの板と、高さ140mの建物")).toEqual([
      "140mm",
      "140m",
    ]);
  });

  it("万や億のあとは、もう1文字までを単位にする", () => {
    expect(extractNumbers("10万円と10万人、3億円")).toEqual([
      "10万円",
      "10万人",
      "3億円",
    ]);
  });

  it("1けたでも、割合や階数は拾う", () => {
    expect(extractNumbers("約8割が反対、5階建て")).toEqual(["8割", "5階"]);
  });
});

describe("findUngroundedNumbers", () => {
  it("根拠の文にある数字だけなら、何も返さない", () => {
    expect(
      findUngroundedNumbers("歩道は3.5mから5.5mになります。", [
        "いま3.5m。空地を足して5.5mになる。",
      ])
    ).toEqual([]);
  });

  it("根拠の文にない数字を返す", () => {
    expect(
      findUngroundedNumbers("住民の9割が反対しています。高さは140mです。", [
        "高さの上限は140m",
      ])
    ).toEqual(["9割"]);
  });

  it("同じ数字でも、単位がちがえば裏づけがないとみなす", () => {
    expect(
      findUngroundedNumbers("住民の9割が賛成です。", ["2026年9月の意見書"])
    ).toEqual(["9割"]);
  });

  it("全角と半角のちがいは、同じ数字として扱う", () => {
    expect(findUngroundedNumbers("１４０ｍ", ["140m"])).toEqual([]);
  });
});

describe("materialsForSide と keepAllowedSourceIds", () => {
  it("自分の側の声と、共通の事実だけを使える", () => {
    const sides = new Set(
      materialsForSide(topic, "for").map((material) => material.side)
    );
    expect([...sides].sort()).toEqual(["for", "neutral"]);
  });

  it("相手の側の声、実在しないID、重複を取り除く", () => {
    expect(
      keepAllowedSourceIds(topic, "for", [
        "for-live-on",
        "against-warmth",
        "no-such-id",
        "wind-forecast",
        "for-live-on",
      ])
    ).toEqual(["for-live-on", "wind-forecast"]);
  });
});

describe("findMaterials", () => {
  it("IDの順に材料を返し、無いIDは飛ばす", () => {
    expect(
      findMaterials(topic, ["status", "no-such-id", "for-cap"]).map(
        (material) => material.id
      )
    ).toEqual(["status", "for-cap"]);
  });
});

describe("restatesUserNumberAsRecord", () => {
  const record = ["高さの上限は140mです。"];

  it("利用者が持ちこんだ数字を、区の話として言い直していたら見つける", () => {
    expect(
      restatesUserNumberAsRecord("区の説明では、高さは200mになります。", record)
    ).toBe(true);
  });

  it("利用者の話として触れているなら、見のがす", () => {
    expect(
      restatesUserNumberAsRecord(
        "あなたの言う200mは、記録では確かめられていません。",
        record
      )
    ).toBe(false);
  });

  it("区や資料の話をしていない文なら、利用者の数字に触れてよい", () => {
    expect(
      restatesUserNumberAsRecord("10階建てなら、空は広く残りますね。", record)
    ).toBe(false);
  });

  it("文ごとに見る。区の話の文と、利用者の数字の文が別なら見のがす", () => {
    expect(
      restatesUserNumberAsRecord(
        "区は上限を決めようとしています。10階建てで足りますか？",
        record
      )
    ).toBe(false);
  });

  it("記録にある数字なら、区の話として言ってよい", () => {
    expect(
      restatesUserNumberAsRecord("区の説明では、上限は140mです。", record)
    ).toBe(false);
  });
});
