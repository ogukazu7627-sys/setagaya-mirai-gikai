import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseColumnBillLink } from "../../shared/utils/column-bill-links";
import {
  getColumnBySlug,
  getColumns,
  readColumnsFromDirectory,
} from "./get-columns";

const CONTENT_DIRECTORY = path.resolve(__dirname, "../../content");

function columnSource(title: string, created: string): string {
  return `---\ntitle: ${title}\nauthor: 雄倉和輝（おぐら かずき）\ncreated: ${created}\nupdated: ${created}\n---\n\n本文です。`;
}

describe("readColumnsFromDirectory", () => {
  const temporaryDirectories: string[] = [];

  function createDirectory(files: Record<string, string>): string {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "columns-"));
    temporaryDirectories.push(directory);
    for (const [fileName, source] of Object.entries(files)) {
      fs.writeFileSync(path.join(directory, fileName), source);
    }
    return directory;
  }

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it("ファイル名を slug にして、新しい順に返す", () => {
    const directory = createDirectory({
      "a-older.md": columnSource("古い記事", "2026-11-29"),
      "b-newer.md": columnSource("新しい記事", "2027-01-18"),
    });

    expect(
      readColumnsFromDirectory(directory).map((column) => column.slug)
    ).toEqual(["b-newer", "a-older"]);
  });

  it("同じ日の記事は、slug の順に返す", () => {
    const directory = createDirectory({
      "second.md": columnSource("2本目", "2026-11-29"),
      "first.md": columnSource("1本目", "2026-11-29"),
    });

    expect(
      readColumnsFromDirectory(directory).map((column) => column.slug)
    ).toEqual(["first", "second"]);
  });

  it("英小文字・数字・ハイフンの名前の .md だけを記事にする", () => {
    const directory = createDirectory({
      "valid-slug-140m.md": columnSource("記事", "2026-11-29"),
      "README.md": "# 置き方の説明",
      "下書き.md": columnSource("日本語の名前", "2026-11-29"),
      "notes.txt": "メモ",
    });

    expect(
      readColumnsFromDirectory(directory).map((column) => column.slug)
    ).toEqual(["valid-slug-140m"]);
  });
});

describe("getColumns / getColumnBySlug", () => {
  it("実行時に読むフォルダが、記事を置いたフォルダと同じ", () => {
    expect(getColumns().map((column) => column.slug)).toEqual(
      readColumnsFromDirectory(CONTENT_DIRECTORY).map((column) => column.slug)
    );
  });

  it("slug から記事を返し、無い slug には null を返す", () => {
    expect(getColumnBySlug("chitose-karasuyama-140m")?.slug).toBe(
      "chitose-karasuyama-140m"
    );
    expect(getColumnBySlug("no-such-article")).toBeNull();
  });
});

describe("リポジトリに置いた読みもの", () => {
  const columns = readColumnsFromDirectory(CONTENT_DIRECTORY);

  it("1本目の記事を、作者名と日付つきで読める", () => {
    const column = columns.find(
      (item) => item.slug === "chitose-karasuyama-140m"
    );

    expect(column).toMatchObject({
      author: "雄倉和輝（おぐら かずき）",
      created: "2026-11-29",
    });
    expect(column?.title.length).toBeGreaterThan(0);
    expect(column?.billIds.length).toBeGreaterThan(0);
  });

  it("どの記事も、更新した日が公開した日より前になっていない", () => {
    for (const column of columns) {
      expect(column.updated >= column.created, column.slug).toBe(true);
    }
  });

  it("どの記事にも、作り手向けメモと説明の抜けがない", () => {
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) {
      expect(column.body).not.toContain("作り手向けメモ");
      expect(column.description.length).toBeGreaterThan(0);
      expect(column.description.length).toBeLessThanOrEqual(120);
    }
  });

  it("サイト内の記事へのリンクは、すべて /bills/<ID> の形になっている", () => {
    for (const column of columns) {
      const siteLinks =
        column.body.match(
          /https:\/\/civictech-setagaya\.org\/bills[^\s)]*/gu
        ) ?? [];
      for (const link of siteLinks) {
        expect(parseColumnBillLink(link), link).not.toBeNull();
      }
    }
  });
});
