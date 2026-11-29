import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Buddy } from "./buddy";

/**
 * 立場をこえる対話の、どの画面でも使う見た目の部品。
 * 背景の枠、白いカード、札、丸いアイコン、エラーの知らせ、まとめ役の見出し。
 */

/** 見出しの折り返しを、行の長さをそろえつつ文節の切れ目に寄せる（対応していないブラウザではふつうに折り返す）。 */
export const HEADING_WRAP = "text-balance [word-break:auto-phrase]";

/** 画面のいちばん上の見出し。 */
export const PAGE_HEADING = cn(
  "text-2xl font-bold leading-snug text-mirai-text",
  HEADING_WRAP
);

/** カードの下に落とす、やわらかい影。 */
export const SOFT_SHADOW = "shadow-lg shadow-primary-strong/10";

/** 書きこむ欄の見た目。薄い地の色と細い線で、欄の場所が分かるようにする。 */
export const SOFT_TEXTAREA =
  "resize-none rounded-3xl border border-mirai-border bg-mirai-surface-gray p-4 text-base leading-7 shadow-none md:text-base";

/** 空色の背景と、中央の読みやすい幅。対話のどの画面でも同じ枠を使う。 */
export function DialogueShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[calc(100dvh-var(--app-header-layout-offset))] bg-dialogue-sky px-4 pb-24 pt-4 sm:pt-12">
      <div className="mx-auto w-full max-w-xl space-y-6">{children}</div>
    </div>
  );
}

/** 大きな角丸の白いカード。 */
export function SoftCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "animate-dialogue-pop rounded-[32px] bg-white p-6",
        SOFT_SHADOW,
        className
      )}
    >
      {children}
    </section>
  );
}

/** 小さな見出しの札。 */
export function Chip({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold",
        className
      )}
    >
      {children}
    </span>
  );
}

/** 丸い台に乗せたアイコン。 */
export function IconBadge({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-full",
        className
      )}
    >
      {children}
    </span>
  );
}

/** うまくいかなかったときの知らせ。 */
export function ErrorNote({
  message,
  className = "bg-white",
}: {
  message: string | null;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={cn(
        "rounded-3xl p-4 text-sm font-bold text-destructive",
        className
      )}
    >
      {message}
    </p>
  );
}

/** まとめ役が出てくる画面の見出し。 */
export function BridgeHeader({
  chip,
  title,
  children,
}: {
  chip: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-4 px-2">
      <div className="flex items-center gap-4">
        <Buddy who="bridge" size={64} className="animate-dialogue-float" />
        <Chip className="bg-dialogue-bridge text-white">{chip}</Chip>
      </div>
      <h1 className={PAGE_HEADING}>{title}</h1>
      {children}
    </header>
  );
}
