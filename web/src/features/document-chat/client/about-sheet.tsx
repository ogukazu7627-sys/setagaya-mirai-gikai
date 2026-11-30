"use client";

import { ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { routes } from "@/lib/routes";
import { formatDate } from "../shared/status";
import {
  type DocumentChatTopic,
  SOURCE_KIND_LABELS,
  type SourceDocument,
} from "../shared/types";

const STEPS = [
  "質問に近い箇所を、資料の中から探します。",
  "AIに渡すのは、その箇所の文だけです。AIは、それを読んで答えを書きます。",
  "答えを出す前に、まず機械で確かめます。引用が資料にそのままあるか。答えの数字や日付が、引用した箇所にあるか。",
  "次に、もう一度AIを呼んで、検査役をさせます。答えを1文ずつ、引用した箇所の文と読み比べて、書かれていないことや、意味の変わった文がないかを見ます。検査役を呼べなかったときは、答えの言葉が引用した箇所とかけ離れていないかを、機械で確かめます。",
  "どれかに通らなかった答えは、1回だけ書き直させます。それでも通らなければ出しません。かわりに、近い箇所を資料の文のまま見せます。",
];

const NOTES = [
  "区の公式なサービスではありません。「みらい議会＠世田谷」が、区の公開資料をもとに作っています。",
  "答えの意味が資料と同じかどうかは、検査役のAIが確かめています（検査役を呼べなかったときの答えは、言葉の重なりまでしか確かめていません）。ただし、AIの検査もまちがうことがあります。意味の変わった文や、資料に書かれていない文を見のがすことも、正しい答えを止めてしまうこともあります。答えは、下に出る資料の文と読み比べてください。大事なことは、資料の原本か、区の担当課で確かめてください。",
  "AIが読むのは、資料のうち質問に近い一部の箇所です。「見当たりません」という答えは、資料のどこにも書かれていない、という意味ではありません。",
  "質問の文は、このサイトには保存しません。答えを作るために、AIの提供会社へ送ります。名前や住所など、個人が分かることは書かないでください。",
  "会話は、このタブの中にだけ残り、タブを閉じると消えます。",
  "画像だけのページと段組みのページは、AIが画像を見て文字に起こし、別の読み取りの結果と突き合わせて確かめました。人が全部のページを見比べたわけではありません。引用は、資料の原本でも確かめてください。",
  "全角の英数字は半角にそろえています。〔 〕の中は、文字に起こすときに付けた注記です。",
];

function DocumentRow({ doc }: { doc: SourceDocument }) {
  return (
    <li>
      <a
        href={doc.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-start gap-2 rounded-2xl bg-white p-4 ring-1 ring-mirai-surface-muted"
      >
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block text-xs leading-6 text-mirai-text-muted">
            {doc.period}・{SOURCE_KIND_LABELS[doc.kind]}
          </span>
          <span className="block text-sm font-bold leading-6 text-mirai-text">
            {doc.title}
          </span>
          {doc.note && (
            <span className="block text-xs leading-6 text-mirai-text-secondary">
              {doc.note}
            </span>
          )}
        </span>
        <ExternalLink
          aria-hidden="true"
          className="mt-2 size-4 shrink-0 text-primary-strong"
        />
      </a>
    </li>
  );
}

/** このAIが何を読み、どう答えを確かめているかの説明と、読んでいる資料の一覧。 */
export function AboutSheet({ topic }: { topic: DocumentChatTopic }) {
  const newestFirst = [...topic.documents].sort((a, b) =>
    b.sortKey.localeCompare(a.sortKey)
  );
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-10 shrink-0 gap-1 bg-white px-3 text-xs text-primary-strong hover:bg-white hover:text-primary-strong"
        >
          <FileText aria-hidden="true" className="size-4" />
          資料{topic.documents.length}点
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[88dvh] max-w-xl gap-0 overflow-y-auto rounded-t-[32px] border-0 bg-mirai-surface p-0"
      >
        <SheetHeader className="space-y-2 p-6 pb-4">
          <SheetTitle className="text-xl font-bold leading-snug text-mirai-text">
            このAIが読んでいる資料
          </SheetTitle>
          <SheetDescription className="text-sm leading-7 text-mirai-text-secondary">
            世田谷区が公開している資料{topic.documents.length}点です。
            {formatDate(topic.asOf)}に集めました（区のページの更新日：
            {topic.officialPage.updated}
            ）。それより後に出た資料は、入っていません。
          </SheetDescription>
          <a
            href={topic.officialPage.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center gap-1 text-sm font-bold text-primary-strong underline underline-offset-4"
          >
            区のページを開く
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        </SheetHeader>

        <div className="space-y-6 px-6 pb-8">
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-mirai-text">
              答えを出すまでの流れ
            </h3>
            <ol className="space-y-2">
              {STEPS.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-4 text-sm leading-7 text-mirai-text"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-dialogue-me-bg text-xs font-bold text-primary-strong"
                  >
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-mirai-text">
              使う前に知っておいてほしいこと
            </h3>
            <ul className="space-y-2">
              {NOTES.map((note) => (
                <li
                  key={note}
                  className="rounded-2xl bg-white p-4 text-sm leading-7 text-mirai-text"
                >
                  {note}
                </li>
              ))}
            </ul>
            <Link
              href={routes.privacy()}
              className="inline-flex min-h-8 items-center text-xs font-bold text-primary-strong underline underline-offset-4"
            >
              プライバシーポリシー
            </Link>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-mirai-text">
              資料の一覧（新しい順）
            </h3>
            <ul className="space-y-2">
              {newestFirst.map((doc) => (
                <DocumentRow key={doc.id} doc={doc} />
              ))}
            </ul>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
