import type { BlockOf, ColumnBlock, ColumnCard } from "../types";
import { isExternalPageUrl, parseColumnBillLink } from "./column-bill-links";
import { isColumnImageFileName } from "./column-links";

/** 部品の名前のあとは、半角でも全角でも空白で区切れる */
const BLOCK_OPEN_PATTERN = /^:::([a-z-]+)(?:[ \t　]+(.*))?$/u;
const BLOCK_CLOSE_PATTERN = /^:::[ \t　]*$/u;
const BLOCK_MARKER_PATTERN = /^[ \t　]*:::/u;
const LIST_ROW_PATTERN = /^[-*][ \t]+(.*)$/u;
const ORDERED_LEAD_PATTERN = /^\d+[.)][ \t]+\*\*(.+?)\*\*[ \t]*(.*)$/u;
const IMAGE_PATTERN = /^!\[(.*)\]\(([^)\s]+)\)$/u;
const LINK_ROW_PATTERN = /^\[(.+)\]\(([^)\s]+)\)(.*)$/u;
const GROUP_HEADING_PATTERN = /^#{2,6}[ \t]+(.+)$/u;
const FIELD_SEPARATOR_PATTERN = /[｜|]/u;
const RATIO_PATTERN = /^(\d+)\/(\d+)$/u;
/** 割合の図で並べる四角の数の上限（多すぎると図として読めない） */
const MAX_RATIO_TOTAL = 20;
/** 手続きの道のりで、いまの位置を表す行の最初の欄 */
const NOW_MARKER = "いまここ";
const BAR_STYLE_BY_LABEL = { 計画: "plan", 案: "alt" } as const;
/** 中身を持たず、1行で書く部品 */
const VOID_BLOCK_NAMES = new Set(["end"]);
/** 1つの記事に1回だけ書ける部品 */
const SINGLE_USE_BLOCK_TYPES = ["summary", "end"] as const;

interface RawBlock {
  name: string | null;
  argument: string;
  lines: string[];
}

type BodyPart =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; rows: string[][] };

function fail(name: string, message: string): never {
  throw new Error(`:::${name} を読めません（${message}）`);
}

function splitFields(text: string): string[] {
  return text.split(FIELD_SEPARATOR_PATTERN).map((field) => field.trim());
}

/**
 * 本文を、ふつうの Markdown と `:::名前` 〜 `:::` の部品に切り分ける。
 */
function splitRawBlocks(body: string): RawBlock[] {
  const blocks: RawBlock[] = [];
  let markdownLines: string[] = [];
  let open: RawBlock | null = null;

  const flushMarkdown = () => {
    if (markdownLines.some((line) => line.trim() !== "")) {
      blocks.push({ name: null, argument: "", lines: markdownLines });
    }
    markdownLines = [];
  };

  for (const line of body.split(/\r?\n/u)) {
    if (open) {
      if (BLOCK_CLOSE_PATTERN.test(line)) {
        blocks.push(open);
        open = null;
      } else if (BLOCK_MARKER_PATTERN.test(line)) {
        fail(open.name ?? "", "閉じる ::: の前に、次の部品が始まっています");
      } else {
        open.lines.push(line);
      }
      continue;
    }

    const opening = line.match(BLOCK_OPEN_PATTERN);
    if (!opening) {
      // 部品のつもりで書いた行を、本文としてそのまま出さない
      if (BLOCK_MARKER_PATTERN.test(line)) {
        throw new Error(
          `「${line.trim()}」を読めません（部品は行の頭から :::名前 で始め、::: で閉じます。対になる始まりのない ::: も書けません）`
        );
      }
      markdownLines.push(line);
      continue;
    }

    flushMarkdown();
    const block = {
      name: opening[1],
      argument: (opening[2] ?? "").trim(),
      lines: [],
    };
    if (VOID_BLOCK_NAMES.has(block.name)) {
      blocks.push(block);
    } else {
      open = block;
    }
  }

  if (open) {
    fail(open.name ?? "", "閉じる ::: がありません");
  }
  flushMarkdown();
  return blocks;
}

/**
 * 部品の中身を、段落と箇条書きの並びとして読む。
 * 箇条書きの各行は「｜」で欄に分ける。
 */
function parseBodyParts(lines: readonly string[]): BodyPart[] {
  const parts: BodyPart[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      parts.push({ kind: "paragraph", text: paragraph.join("") });
      paragraph = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === "") {
      flushParagraph();
      continue;
    }
    const row = line.match(LIST_ROW_PATTERN);
    if (!row) {
      paragraph.push(line);
      continue;
    }
    flushParagraph();
    const last = parts.at(-1);
    if (last?.kind === "list") {
      last.rows.push(splitFields(row[1]));
    } else {
      parts.push({ kind: "list", rows: [splitFields(row[1])] });
    }
  }
  flushParagraph();
  return parts;
}

/**
 * 部品の中身を読み、段落（P）と箇条書き（L）の並びが決まりどおりかを確かめる。
 * 決まりにない行を、黙って捨てないため。
 */
function parseShapedBody(
  name: string,
  lines: readonly string[],
  shape: RegExp,
  expected: string
): BodyPart[] {
  const parts = parseBodyParts(lines);
  const actual = parts
    .map((part) => (part.kind === "list" ? "L" : "P"))
    .join("");
  if (!shape.test(actual)) {
    fail(name, `中身は「${expected}」の順に書いてください`);
  }
  return parts;
}

function findLists(parts: readonly BodyPart[]) {
  return parts.flatMap((part, index) =>
    part.kind === "list" ? [{ index, rows: part.rows }] : []
  );
}

function paragraphAt(parts: readonly BodyPart[], index: number): string {
  const part = parts[index];
  return part?.kind === "paragraph" ? part.text : "";
}

function joinLines(lines: readonly string[]): string {
  return lines
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("");
}

function requireTitle(name: string, argument: string): string {
  if (!argument) {
    fail(name, "部品の名前のあとに、見出しを書いてください");
  }
  return argument;
}

/**
 * `[題名](URL)` で始まる1行を、カード1枚として読む。
 * リンク先はサイト内の記事。allowExternal のときは、サイトの外のページも書ける。
 */
function parseCardLink(
  name: string,
  text: string,
  options: { allowExternal?: boolean } = {}
): { href: string; title: string; rest: string } {
  const link = text.match(LINK_ROW_PATTERN);
  if (!link) {
    fail(name, `「[題名](URL)」の形で書いてください: ${text}`);
  }
  const isAllowed =
    parseColumnBillLink(link[2]) !== null ||
    (options.allowExternal === true && isExternalPageUrl(link[2]));
  if (!isAllowed) {
    fail(
      name,
      options.allowExternal
        ? `サイト内の記事（/bills/<ID>）か、サイトの外のページ（https://…）へのリンクにしてください: ${text}`
        : `サイト内の記事（/bills/<ID>）へのリンクにしてください: ${text}`
    );
  }
  return { href: link[2], title: link[1], rest: link[3].trim() };
}

function parseSummary(block: RawBlock): ColumnBlock {
  const items = block.lines
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const item = line.match(ORDERED_LEAD_PATTERN);
      if (!item) {
        fail(
          "summary",
          `「1. **大事な文** 補足」の形で書いてください: ${line}`
        );
      }
      return { lead: item[1], note: item[2] };
    });
  if (items.length === 0) {
    fail("summary", "項目がありません");
  }
  return {
    type: "summary",
    title: requireTitle("summary", block.argument),
    items,
  };
}

function parseScenes(block: RawBlock): BlockOf<"scenes"> {
  const name = block.name ?? "scenes";
  const images: Array<{ src: string; alt: string }> = [];
  const captionLines: string[] = [];
  for (const rawLine of block.lines) {
    const line = rawLine.trim();
    if (line === "") {
      continue;
    }
    const image = line.match(IMAGE_PATTERN);
    if (!image) {
      captionLines.push(line);
      continue;
    }
    if (!isColumnImageFileName(image[2])) {
      fail(name, `画像はファイル名だけで書いてください: ${image[2]}`);
    }
    images.push({ src: image[2], alt: image[1] });
  }
  if (images.length === 0) {
    fail(name, "画像がありません");
  }
  return { type: "scenes", images, caption: captionLines.join("") };
}

function parsePhoto(block: RawBlock): ColumnBlock {
  // 書き方は動画の場面と同じ（画像の行と説明の文）。画像が1枚という所だけ違う
  const scenes = parseScenes(block);
  if (scenes.images.length !== 1) {
    fail(
      "photo",
      "画像は1枚だけ書いてください（続けて置くときは、部品を分けます）"
    );
  }
  return { type: "photo", image: scenes.images[0], caption: scenes.caption };
}

function parseVoice(block: RawBlock): ColumnBlock {
  const [source = "", note = ""] = splitFields(block.argument);
  const quote = joinLines(block.lines);
  if (!quote) {
    fail("voice", "引用する文がありません");
  }
  return { type: "voice", quote, source, note };
}

function parseCards(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody("cards", block.lines, /^L$/u, "箇条書き");
  const cards: ColumnCard[] = findLists(parts)[0].rows.map((fields) => {
    const { href, title, rest } = parseCardLink("cards", fields[0], {
      allowExternal: true,
    });
    if (rest !== "") {
      // かっこをふくむ URL などで、リンクが途中で切れたまま出るのを防ぐ
      fail(
        "cards",
        `リンクのあとは「｜」で区切ってください（URL に ) があると読めません）: ${fields[0]}`
      );
    }
    return { href, title, meta: fields[1] ?? "", teaser: fields[2] ?? "" };
  });
  return { type: "cards", label: block.argument, cards };
}

function parseIndex(block: RawBlock): ColumnBlock {
  const groups: BlockOf<"index">["groups"] = [];
  for (const rawLine of block.lines) {
    const line = rawLine.trim();
    if (line === "") {
      continue;
    }
    const heading = line.match(GROUP_HEADING_PATTERN);
    if (heading) {
      groups.push({ title: heading[1], items: [] });
      continue;
    }
    const row = line.match(LIST_ROW_PATTERN);
    const group = groups.at(-1);
    if (!row || !group) {
      fail(
        "index",
        `「### 分野」と「- [題名](URL)（補足）」で書いてください: ${line}`
      );
    }
    const { href, title, rest } = parseCardLink("index", row[1]);
    group.items.push({
      href,
      title,
      meta: rest.replace(/^[（(](.*)[）)]$/u, "$1"),
      teaser: "",
    });
  }
  if (groups.length === 0) {
    fail("index", "分野がありません");
  }
  return { type: "index", label: block.argument, groups };
}

function parseBars(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody(
    "bars",
    block.lines,
    /^P?LP?$/u,
    "要点の段落（なくてもよい）・棒の箇条書き・注の段落（なくてもよい）"
  );
  const [list] = findLists(parts);
  const bars = list.rows.map(
    ([value, label = "", amountText = "", style = ""]) => {
      const amount = Number(amountText);
      if (!value || !label || !Number.isFinite(amount) || amount <= 0) {
        fail(
          "bars",
          `「- 表示する値｜名前｜数」の形で書いてください: ${value}`
        );
      }
      if (style !== "" && !Object.hasOwn(BAR_STYLE_BY_LABEL, style)) {
        fail("bars", `4つ目の欄は「計画」か「案」です: ${style}`);
      }
      return {
        value,
        label,
        amount,
        style:
          style === ""
            ? ("built" as const)
            : BAR_STYLE_BY_LABEL[style as keyof typeof BAR_STYLE_BY_LABEL],
      };
    }
  );
  return {
    type: "bars",
    title: requireTitle("bars", block.argument),
    lead: paragraphAt(parts, list.index - 1),
    bars,
    note: paragraphAt(parts, list.index + 1),
  };
}

function parseNamedRows(name: string, rows: readonly string[][]) {
  return rows.map(([rowName, description = ""]) => {
    if (!rowName || !description) {
      fail(name, `「- 名前｜説明」の形で書いてください: ${rowName}`);
    }
    return { name: rowName, description };
  });
}

function parseRoles(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody(
    "roles",
    block.lines,
    /^L(?:PL)?$/u,
    "役割の箇条書き（つづけて、段落と2つ目の箇条書きも書ける）"
  );
  const [roles, routes] = findLists(parts);
  return {
    type: "roles",
    title: requireTitle("roles", block.argument),
    roles: parseNamedRows("roles", roles.rows),
    routesTitle: routes ? paragraphAt(parts, routes.index - 1) : "",
    routes: routes ? parseNamedRows("roles", routes.rows) : [],
  };
}

function parseRatio(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody(
    "ratio",
    block.lines,
    /^LP?$/u,
    "2行の箇条書き・注の段落（なくてもよい）"
  );
  const [list] = findLists(parts);
  const [figureRow, ratioRow] = list.rows;
  const ratio = ratioRow?.[0]?.match(RATIO_PATTERN);
  if (list.rows.length !== 2 || !figureRow[0] || !ratio) {
    fail("ratio", "「- 数｜単位」と「- 8/10｜説明」の2行で書いてください");
  }
  const filled = Number(ratio[1]);
  const total = Number(ratio[2]);
  if (total === 0 || total > MAX_RATIO_TOTAL || filled > total) {
    fail(
      "ratio",
      `割合は「塗る数/全体の数」で、全体の数は${MAX_RATIO_TOTAL}までです: ${ratioRow[0]}`
    );
  }
  return {
    type: "ratio",
    title: requireTitle("ratio", block.argument),
    figure: figureRow[0],
    unit: figureRow[1] ?? "",
    filled,
    total,
    statement: ratioRow[1] ?? "",
    note: paragraphAt(parts, list.index + 1),
  };
}

function parseTargets(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody(
    "targets",
    block.lines,
    /^P?L$/u,
    "要点の段落（なくてもよい）・目標の箇条書き"
  );
  const [list] = findLists(parts);
  return {
    type: "targets",
    title: requireTitle("targets", block.argument),
    lead: paragraphAt(parts, list.index - 1),
    targets: list.rows.map((fields) => fields[0]),
  };
}

function parseSteps(block: RawBlock): ColumnBlock {
  const parts = parseShapedBody("steps", block.lines, /^L$/u, "箇条書き");
  let reachedNow = false;
  const steps = findLists(parts)[0].rows.map(([time, text = "", tag = ""]) => {
    if (!time || !text) {
      fail("steps", `「- 時期｜出来事」の形で書いてください: ${time}`);
    }
    if (time === NOW_MARKER) {
      reachedNow = true;
      return { kind: "now" as const, time, text, tag };
    }
    return {
      kind: reachedNow ? ("next" as const) : ("done" as const),
      time,
      text,
      tag,
    };
  });
  return { type: "steps", title: requireTitle("steps", block.argument), steps };
}

function parseClosing(block: RawBlock): ColumnBlock {
  const text = joinLines(block.lines);
  if (!text) {
    fail("closing", "文がありません");
  }
  return { type: "closing", text };
}

const BLOCK_PARSERS: Record<string, (block: RawBlock) => ColumnBlock> = {
  summary: parseSummary,
  scenes: parseScenes,
  photo: parsePhoto,
  voice: parseVoice,
  cards: parseCards,
  index: parseIndex,
  bars: parseBars,
  roles: parseRoles,
  ratio: parseRatio,
  targets: parseTargets,
  steps: parseSteps,
  closing: parseClosing,
  end: () => ({ type: "end" }),
};

/**
 * 読みものの本文を、上から順に部品へ分ける。
 * 書き方のまちがいは、その場でエラーにする（テストとビルドで気づける）。
 */
export function parseColumnBlocks(body: string): ColumnBlock[] {
  const blocks = splitRawBlocks(body).map((block): ColumnBlock => {
    if (block.name === null) {
      return { type: "markdown", markdown: block.lines.join("\n").trim() };
    }
    if (!Object.hasOwn(BLOCK_PARSERS, block.name)) {
      fail(block.name, "この名前の部品はありません");
    }
    return BLOCK_PARSERS[block.name](block);
  });

  for (const type of SINGLE_USE_BLOCK_TYPES) {
    if (blocks.filter((block) => block.type === type).length > 1) {
      fail(type, "1つの記事に1回だけ書けます");
    }
  }
  return blocks;
}
