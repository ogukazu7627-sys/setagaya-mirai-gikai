// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ColumnCopyLinkButton } from "./column-copy-link-button";

const URL = "https://civictech-setagaya.org/columns/ekimae";

/** クリップボードの新しい API が断られる環境（アプリの中のブラウザなど）をつくる */
function denyClipboardApi() {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: () => Promise.reject(new Error("Write permission denied.")),
    },
  });
}

describe("ColumnCopyLinkButton", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "execCommand");
  });

  it("押すと記事の URL を写し、写したことを知らせる", async () => {
    const user = userEvent.setup();
    render(<ColumnCopyLinkButton url={URL} />);

    await user.click(screen.getByRole("button", { name: "リンクをコピー" }));

    expect(await navigator.clipboard.readText()).toBe(URL);
    expect(
      await screen.findByRole("button", { name: "コピーしました" })
    ).toBeInTheDocument();
  });

  it("新しい API が断られても、古いやり方で写せれば写したことを知らせる", async () => {
    const user = userEvent.setup();
    denyClipboardApi();
    const copiedTexts: string[] = [];
    document.execCommand = (command: string) => {
      const selected = document.activeElement;
      if (command === "copy" && selected instanceof HTMLTextAreaElement) {
        copiedTexts.push(selected.value);
        return true;
      }
      return false;
    };
    render(<ColumnCopyLinkButton url={URL} />);

    await user.click(screen.getByRole("button", { name: "リンクをコピー" }));

    expect(copiedTexts).toEqual([URL]);
    expect(
      await screen.findByRole("button", { name: "コピーしました" })
    ).toBeInTheDocument();
    // 写すために置いた入力欄を画面に残さず、焦点を押したボタンへ戻す
    expect(document.querySelector("textarea")).toBeNull();
    expect(
      screen.getByRole("button", { name: "コピーしました" })
    ).toHaveFocus();
  });

  it("どちらのやり方でも写せなければ、写せなかったことを知らせる", async () => {
    const user = userEvent.setup();
    denyClipboardApi();
    document.execCommand = () => false;
    render(<ColumnCopyLinkButton url={URL} />);

    await user.click(screen.getByRole("button", { name: "リンクをコピー" }));

    expect(
      await screen.findByRole("button", { name: "コピーできませんでした" })
    ).toBeInTheDocument();
  });
});
