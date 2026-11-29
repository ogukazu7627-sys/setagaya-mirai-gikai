import "server-only";

import type { ColumnTocEntry } from "../../shared/utils/build-column-document";

export function ColumnToc({ entries }: { entries: readonly ColumnTocEntry[] }) {
  return (
    <details open className="group mt-10 border-y border-mirai-border-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-bold [&::-webkit-details-marker]:hidden">
        目次
        <span
          aria-hidden="true"
          className="text-xs font-medium text-mirai-text-muted"
        >
          <span className="group-open:hidden">ひらく</span>
          <span className="hidden group-open:inline">とじる</span>
        </span>
      </summary>
      <nav aria-label="目次">
        <ol className="pb-2">
          {entries.map((entry) => (
            <li key={entry.id}>
              <a
                href={`#${entry.id}`}
                className={`block border-t border-mirai-border-soft py-2.5 text-sm leading-6 hover:text-primary-strong ${
                  entry.level === 3
                    ? "pl-4 text-mirai-text-muted"
                    : "text-mirai-text-secondary"
                }`}
              >
                {entry.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}
