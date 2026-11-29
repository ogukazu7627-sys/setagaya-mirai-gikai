import "server-only";

import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import type { Route } from "next";
import Link from "next/link";
import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { rehypeExternalLinks } from "@/lib/markdown/rehype-external-links";
import {
  applyColumnBillLinks,
  parseColumnMarkdown,
} from "../../shared/utils/column-bill-links";

const COLUMN_BODY_CLASS_NAME = [
  "text-base leading-8 text-mirai-text md:text-lg md:leading-9",
  "[&>*:first-child]:mt-0",
  "[&_p]:mt-6",
  // 章の見出し。上に短い帯を置いて、長い本文の区切りを見つけやすくする
  "[&_h2]:mt-16 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:leading-10",
  "[&_h2]:[word-break:auto-phrase] md:[&_h2]:text-3xl md:[&_h2]:leading-[48px]",
  "[&_h2]:before:mb-6 [&_h2]:before:block [&_h2]:before:h-1 [&_h2]:before:w-12",
  "[&_h2]:before:rounded-full [&_h2]:before:bg-primary-accent",
  "[&_h3]:mt-12 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:leading-8",
  "[&_h3]:[word-break:auto-phrase] md:[&_h3]:text-2xl md:[&_h3]:leading-10",
  "[&_h3+p]:mt-4 [&_h3+ul]:mt-4",
  "[&_ul]:mt-6 [&_ul]:list-disc [&_ul]:pl-6",
  "[&_ol]:mt-6 [&_ol]:list-decimal [&_ol]:pl-6",
  "[&_li]:mt-2 [&_li]:marker:text-primary-accent [&_li>p]:mt-0",
  "[&_strong]:font-bold",
  "[&_a]:font-medium [&_a]:text-primary-strong [&_a]:underline",
  "[&_a]:decoration-primary-accent/50 [&_a]:underline-offset-4",
  "[&_a:hover]:decoration-primary-strong",
  "[&_blockquote]:mt-6 [&_blockquote]:border-l-4",
  "[&_blockquote]:border-mirai-border [&_blockquote]:pl-4",
  "[&_blockquote]:text-mirai-text-secondary",
  "[&_hr]:my-12 [&_hr]:border-mirai-border",
].join(" ");

function ColumnBodyLink({ href, children, ...props }: ComponentProps<"a">) {
  if (href?.startsWith("/")) {
    // 記事を何十本も先読みしないよう、押されてから読みこむ
    return (
      <Link href={href as Route} prefetch={false}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

interface ColumnBodyProps {
  body: string;
  /** いま公開されていて /bills/<ID> を開ける記事の ID */
  publishedBillIds: ReadonlySet<string>;
}

export function ColumnBody({ body, publishedBillIds }: ColumnBodyProps) {
  const tree = parseColumnMarkdown(body);
  applyColumnBillLinks(tree, publishedBillIds);
  rehypeExternalLinks()(tree);

  return (
    <div className={COLUMN_BODY_CLASS_NAME}>
      {toJsxRuntime(tree, {
        Fragment,
        jsx,
        jsxs,
        components: { a: ColumnBodyLink },
      })}
    </div>
  );
}
