import "server-only";

import type { Root } from "hast";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import type { Route } from "next";
import Link from "next/link";
import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

const BODY_LINK_CLASS_NAME =
  "text-primary-strong underline underline-offset-4 hover:decoration-2";

function ColumnBodyLink({ href, children, ...props }: ComponentProps<"a">) {
  if (href?.startsWith("/")) {
    // 記事を何十本も先読みしないよう、押されてから読みこむ
    return (
      <Link
        href={href as Route}
        prefetch={false}
        className={BODY_LINK_CLASS_NAME}
      >
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...props} className={BODY_LINK_CLASS_NAME}>
      {children}
    </a>
  );
}

type HeadingProps = ComponentProps<"h3"> & { "data-quote-heading"?: string };

/**
 * 小見出し。かぎかっこで始まるものは、届いた声の言い換えとして、ふきだしで出す。
 */
function createColumnSubheading(quoteHeadingLabel: string | null) {
  return function ColumnSubheading({
    id,
    children,
    "data-quote-heading": isQuoteHeading,
  }: HeadingProps) {
    if (!isQuoteHeading) {
      return <h3 id={id}>{children}</h3>;
    }
    return (
      <div id={id} className="mt-14">
        {quoteHeadingLabel ? (
          <small className="mb-2 block text-xs leading-5 font-bold text-mirai-text-muted">
            {quoteHeadingLabel}
          </small>
        ) : null}
        <h3 className="relative inline-block rounded-2xl bg-mirai-surface px-6 py-4 text-[19px] leading-8 font-bold [word-break:auto-phrase] after:absolute after:-bottom-[7px] after:left-8 after:size-4 after:rotate-45 after:rounded-[3px] after:bg-mirai-surface after:content-['']">
          {children}
        </h3>
      </div>
    );
  };
}

interface ColumnMarkdownProps {
  tree: Root;
  quoteHeadingLabel: string | null;
}

/**
 * ふつうの Markdown で書いた部分。見た目は、親（本文の枠）の直下の要素として決める。
 */
export function ColumnMarkdown({
  tree,
  quoteHeadingLabel,
}: ColumnMarkdownProps) {
  return toJsxRuntime(tree, {
    Fragment,
    jsx,
    jsxs,
    components: {
      a: ColumnBodyLink,
      h3: createColumnSubheading(quoteHeadingLabel),
    },
  });
}
