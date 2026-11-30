import { flatten, type TextSpan, withoutNotes } from "./text";
import type { DocumentChatTableHeader, Passage, QuotedCell } from "./types";

/**
 * 表の行の引用を、読める形にする。
 *
 * 資料の表は、文字に起こすときに「1行＝表の1行、セルは | で区切る」形にしてある。
 * | は資料の文字ではない。そのまま画面に出すと読みにくいうえ、列の見出しが無いと、
 * どのセルが何の値か（どちらの地区の制限か、など）が分からない。
 *
 * どの行が見出しかは、機械で決めない。見出しのない表（問合せ先の一覧、年表）では、
 * 前の行を見出しと取りちがえるため。目で確かめた見出しの行だけを、事案の設定に書いて使う。
 *
 * 見出しを添えるのは、2列めから。先頭のセルは、その行の名前（「⑦建築物等の高さの最高限度」など）として、
 * そのまま見せる。見出しの行の先頭のセルは、列の名前でなく、見出しの行そのものの名前
 * （「地区の区分」）であることがあり、行の名前の上に添えると読みちがえるため。
 */

const BAR = "|";
/** 画面に出す引用で、セルの間に置く空白。 */
const CELL_GAP = "　";

type TablePassage = Pick<Passage, "text" | "tableHeaders">;

const isRow = (line: string) => line.includes(BAR);
const cellsOfRow = (row: string) => row.split(BAR).map((cell) => cell.trim());

/** 文の中の、セルの区切り（|）を、空白に置きかえる。 */
export function withoutCellBreaks(text: string) {
  return text.replace(/\s*\|\s*/g, CELL_GAP).trim();
}

/** セルごとの文を、区切りを出さずに1つの文にする。 */
export function joinCells(cells: readonly Pick<QuotedCell, "text">[]) {
  return cells.map((cell) => cell.text).join(CELL_GAP);
}

/** 列の見出しが1つでも付いているか。付いていなければ、セルごとには見せない。 */
export function hasHeader(cells: readonly QuotedCell[]) {
  return cells.some((cell) => cell.header);
}

/** 箇所に、その箇所の表にかかる見出しの行を付ける。 */
export function attachTableHeaders(
  passages: readonly Passage[],
  headers: readonly DocumentChatTableHeader[] = []
): Passage[] {
  return passages.map((passage) => {
    const tableHeaders = headers
      .filter((header) => header.passageIds.includes(passage.id))
      .map((header) => header.row);
    return tableHeaders.length > 0 ? { ...passage, tableHeaders } : passage;
  });
}

/**
 * 前の箇所から続いている表の、見出しの行（この箇所の本文には無いもの）。
 * この箇所が表の行から始まっていなければ、続きの表は無いので、空。
 */
export function carriedHeaderRows(passage: TablePassage): string[] {
  const lines = passage.text.split("\n");
  if (!isRow(lines[0] ?? "")) return [];
  return (passage.tableHeaders ?? []).filter((row) => !lines.includes(row));
}

/**
 * その行にかかる、見出しのセル。
 *
 * その行から上へ、表の行が続いているあいだだけ見て、いちばん近い見出しの行を使う
 * （表でない行をはさんだ先の見出しは、別の表のもの）。
 * 上に見出しが無く、表がこの箇所の頭から始まっていれば、前の箇所から続いている表なので、
 * この箇所の本文に無い見出しを使う。
 * どちらも、セルの数が同じ見出しが1つに決まるときだけ（結合されたセルのある行には付けない）。
 */
function headerFor(passage: TablePassage, lineStart: number, line: string) {
  const headers = passage.tableHeaders ?? [];
  if (headers.length === 0 || headers.includes(line)) return null;
  const above = passage.text.slice(0, lineStart).split("\n").slice(0, -1);
  const rowsAbove = above.slice(above.findLastIndex((row) => !isRow(row)) + 1);
  let candidates = rowsAbove.filter((row) => headers.includes(row)).slice(-1);
  if (candidates.length === 0 && rowsAbove.length === above.length)
    candidates = carriedHeaderRows(passage);
  const count = cellsOfRow(line).length;
  const matched = candidates
    .map(cellsOfRow)
    .filter((cells) => cells.length === count);
  return matched.length === 1 ? matched[0] : null;
}

/** セルのうち、AIが示した所だけ。セルに続きがあれば「…」を付ける。 */
function clipped(text: string, cellRange: TextSpan, span: TextSpan) {
  const end = Math.min(cellRange.end, span.end);
  const part = flatten(text.slice(Math.max(cellRange.start, span.start), end));
  const rest = flatten(withoutNotes(text.slice(end, cellRange.end)));
  return rest ? `${part}…` : part;
}

/**
 * 引用が表の1行の中にあれば、画面に見せるセルを返す。表の行でなければ null。
 *
 * 行が短ければ行ぜんたいを、長ければ引用がかかるセルだけを、
 * それも長ければAIが示した所だけを（続きがあれば「…」を付けて）見せる。
 * 列の見出しが分かっていれば、セルごとに添える。
 */
export function quotedCells(
  passage: TablePassage,
  span: TextSpan,
  limit: number
): QuotedCell[] | null {
  const passageText = passage.text;
  const lineStart = passageText.lastIndexOf("\n", span.start - 1) + 1;
  const line = passageText.slice(lineStart).split("\n", 1)[0];
  if (span.end > lineStart + line.length || !isRow(line)) return null;

  const headerCells = headerFor(passage, lineStart, line);
  const row: (QuotedCell & { range: TextSpan })[] = [];
  let cellStart = lineStart;
  for (const [index, rawCell] of line.split(BAR).entries()) {
    row.push({
      range: { start: cellStart, end: cellStart + rawCell.length },
      header: index === 0 ? "" : (headerCells?.[index] ?? ""),
      text: flatten(withoutNotes(rawCell)),
    });
    cellStart += rawCell.length + BAR.length;
  }

  const visible = row.filter((cell) => cell.text);
  const touched = visible.filter(
    ({ range }) => range.start < span.end && span.start < range.end
  );
  const fits = (cells: typeof row) => joinCells(cells).length <= limit;
  const shown =
    [visible, touched].find(fits) ??
    touched.map((cell) => ({
      ...cell,
      text: clipped(passageText, cell.range, span),
    }));
  const cells = shown
    .filter((cell) => cell.text)
    .map((cell) => ({ header: cell.header, text: cell.text }));
  return cells.length > 0 ? cells : null;
}

/**
 * 箇所の1行めが、列の見出しの分かる表の行なら、その行のセルを返す。
 * 表が前の箇所から続いている箇所は、頭から抜き出しても、どのセルがどの列の値か分からない。
 * そういう箇所は、頭の1行を、見出しを添えて見せる。長すぎる行と、見出しの分からない行は null。
 */
export function leadingRowCells(
  passage: TablePassage,
  limit: number
): QuotedCell[] | null {
  const line = passage.text.split("\n", 1)[0];
  const cells = quotedCells(passage, { start: 0, end: line.length }, limit);
  if (!cells || !hasHeader(cells)) return null;
  // 行が長いと quotedCells は切りつめた文を返す。箇所の頭として見せるのは、行ぜんたいが収まるときだけ。
  return joinCells(cells).length <= limit ? cells : null;
}
