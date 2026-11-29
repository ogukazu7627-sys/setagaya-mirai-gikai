"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const RESULT_LABEL_DURATION_MS = 2000;

const LABELS = {
  idle: "リンクをコピー",
  copied: "コピーしました",
  failed: "コピーできませんでした",
} as const;

type CopyState = keyof typeof LABELS;

/**
 * 文字をクリップボードへ写す。写せたら true。
 * アプリの中のブラウザなど、新しい API が使えない所では、古いやり方（選んでコピー）を試す。
 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 下の古いやり方に進む
  }

  const previouslyFocused = document.activeElement;
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.className = "fixed top-0 left-0 opacity-0";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textArea.remove();
    // 写すために移した焦点を、押したボタンへ戻す
    if (previouslyFocused instanceof HTMLElement) {
      previouslyFocused.focus();
    }
  }
}

interface ColumnCopyLinkButtonProps {
  url: string;
  className?: string;
}

export function ColumnCopyLinkButton({
  url,
  className,
}: ColumnCopyLinkButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") {
      return;
    }
    const timer = setTimeout(() => setState("idle"), RESULT_LABEL_DURATION_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const handleCopy = async () => {
    setState((await copyText(url)) ? "copied" : "failed");
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleCopy}
      className={className}
    >
      <span aria-live="polite">{LABELS[state]}</span>
    </Button>
  );
}
