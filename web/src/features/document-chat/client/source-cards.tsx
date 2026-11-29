import { ExternalLink, FileText } from "lucide-react";
import { sourceHref } from "../shared/source-href";
import {
  type AnswerSource,
  SOURCE_KIND_LABELS,
  type SourceDocument,
} from "../shared/types";

function SourceCard({
  source,
  doc,
}: {
  source: AnswerSource;
  doc: SourceDocument;
}) {
  return (
    <li className="space-y-2 rounded-3xl bg-white p-4 ring-1 ring-mirai-surface-muted">
      <blockquote className="rounded-2xl bg-document-mark px-4 py-2 font-mirai-serif text-sm leading-7 text-mirai-text">
        「{source.quote}」
      </blockquote>
      <p className="text-xs leading-6 text-mirai-text-secondary">
        <span className="mr-2 inline-block rounded-full bg-mirai-surface-grouped px-2 font-bold text-mirai-text">
          {SOURCE_KIND_LABELS[doc.kind]}
        </span>
        {doc.title}
        {doc.isPdf && `　${source.page}ページ`}
        <span className="text-mirai-text-muted">（{doc.period}）</span>
      </p>
      {source.context && (
        <p className="text-xs leading-6 text-mirai-text-muted">
          資料の中の見出し：{source.context}
        </p>
      )}
      {source.fromImage && (
        <p className="text-xs leading-6 text-mirai-text-muted">
          画像のページを、文字に起こしたものです。
        </p>
      )}
      <a
        href={sourceHref(doc, source.page)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-8 items-center gap-1 text-xs font-bold text-primary-strong underline underline-offset-4"
      >
        区の資料のこのページを開く
        <ExternalLink aria-hidden="true" className="size-3" />
      </a>
    </li>
  );
}

/** 答えの根拠にした箇所（または、近い内容がありそうな箇所）を、資料の文のまま見せる。 */
export function SourceCards({
  heading,
  sources,
  documents,
}: {
  heading: string;
  sources: readonly AnswerSource[];
  documents: readonly SourceDocument[];
}) {
  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  const known = sources.flatMap((source) => {
    const doc = byId.get(source.docId);
    return doc ? [{ source, doc }] : [];
  });
  if (known.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-xs font-bold text-mirai-text-muted">
        <FileText aria-hidden="true" className="size-4" />
        {heading}
      </p>
      <ul className="space-y-2">
        {known.map(({ source, doc }) => (
          <SourceCard
            key={`${source.passageId}:${source.quote}`}
            source={source}
            doc={doc}
          />
        ))}
      </ul>
    </div>
  );
}
