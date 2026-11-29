import { ChevronDown, ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { findMaterials } from "../shared/grounding";
import { type DialogueTopic, MATERIAL_KIND_LABELS } from "../shared/types";

/**
 * 発言や案の根拠にした材料を、札つきで見せる。
 * たたんだ状態では「だれの言葉か」とテーマだけを出し、開くと原文と出どころが読める。
 */
export function MaterialSources({
  topic,
  ids,
  heading = "この話のもと",
}: {
  topic: DialogueTopic;
  ids: readonly string[];
  heading?: string;
}) {
  const materials = findMaterials(topic, ids);
  if (materials.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-xs font-bold text-mirai-text-muted">
        <FileText aria-hidden="true" className="size-4" />
        {heading}
      </p>
      <ul className="space-y-2">
        {materials.map((material) => (
          <li key={material.id}>
            <details className="group/source rounded-3xl bg-white ring-1 ring-mirai-surface-muted">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 text-xs text-mirai-text-secondary [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className="shrink-0 rounded-full bg-mirai-surface-grouped px-2 py-1 font-bold text-mirai-text">
                    {MATERIAL_KIND_LABELS[material.kind]}
                  </span>
                  <span className="leading-6">{material.theme}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 shrink-0 transition-transform group-open/source:rotate-180"
                />
              </summary>
              <div className="space-y-2 px-4 pb-4 pt-2 text-sm leading-7 text-mirai-text">
                {material.quote ? (
                  <blockquote className="rounded-2xl bg-mirai-surface p-4 font-mirai-serif">
                    「{material.quote}」
                  </blockquote>
                ) : (
                  <p className="rounded-2xl bg-mirai-surface p-4">
                    {material.summary}
                  </p>
                )}
                <p className="text-xs leading-6 text-mirai-text-muted">
                  {material.quote ? "原文。" : "要旨。"}出どころ：
                  {material.sourceLabel}
                </p>
                {material.sourceUrl && (
                  <a
                    href={material.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary-strong underline underline-offset-4"
                  >
                    区の資料を開く
                    <ExternalLink aria-hidden="true" className="size-3" />
                  </a>
                )}
                {material.billId && (
                  <Link
                    href={routes.billDetail(material.billId)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary-strong underline underline-offset-4"
                  >
                    みらい議会の記事を読む
                  </Link>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
