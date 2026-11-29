import {
  CircleHelp,
  Compass,
  type LucideIcon,
  Phone,
  Scale,
  SearchX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AnswerStatus,
  ChatAnswer,
  DocumentChatTopic,
} from "../shared/types";
import { Guide } from "./guide";
import { SourceCards } from "./source-cards";

/** 3つの点を、少しずつずらして動かす。 */
const TYPING_DELAYS = [
  "[animation-delay:0ms]",
  "[animation-delay:150ms]",
  "[animation-delay:300ms]",
] as const;

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-4">
      {text.split(/\n{2,}/).map((paragraph) => (
        <p key={paragraph} className="whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

export function UserBubble({ text }: { text: string }) {
  return (
    <div className="ml-auto w-fit max-w-[80%] animate-dialogue-pop rounded-3xl rounded-tr-lg bg-dialogue-me-bg p-4 text-[15px] leading-7 text-mirai-text">
      <span className="sr-only">あなた：</span>
      <Paragraphs text={text} />
    </div>
  );
}

/** 資料から答えられなかったときの印。なぜ答えが無いのかを、色でなく絵と言葉で伝える。 */
const NOTICE_ICONS: Record<Exclude<AnswerStatus, "answered">, LucideIcon> = {
  not_found: SearchX,
  withheld: CircleHelp,
  no_opinion: Scale,
  out_of_scope: Compass,
};

function Contacts({ topic }: { topic: DocumentChatTopic }) {
  return (
    <div className="space-y-2 rounded-3xl bg-white p-4 ring-1 ring-mirai-surface-muted">
      <p className="text-xs font-bold text-mirai-text-muted">
        区の担当課（区のホームページより）
      </p>
      <ul className="space-y-2">
        {topic.contacts.map((contact) => (
          <li key={contact.phone} className="text-sm leading-6 text-mirai-text">
            <span className="block text-xs text-mirai-text-secondary">
              {contact.label}
            </span>
            {contact.name}
            <a
              href={`tel:${contact.phone}`}
              className="ml-2 inline-flex min-h-8 items-center gap-1 font-bold text-primary-strong underline underline-offset-4"
            >
              <Phone aria-hidden="true" className="size-3" />
              {contact.phone}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AnswerBubble({
  topic,
  answer,
}: {
  topic: DocumentChatTopic;
  answer: ChatAnswer;
}) {
  const answered = answer.status === "answered";
  const NoticeIcon =
    answer.status === "answered" ? null : NOTICE_ICONS[answer.status];
  const needsContact =
    answer.status === "not_found" || answer.status === "withheld";
  return (
    <div className="flex animate-dialogue-pop items-start gap-2">
      <Guide size={40} />
      <div className="min-w-0 flex-1 space-y-2">
        <div
          className={cn(
            "w-fit max-w-full rounded-3xl rounded-tl-lg p-4 text-[15px] leading-7 text-mirai-text",
            answered ? "bg-mirai-surface" : "bg-mirai-surface-gray"
          )}
        >
          <span className="sr-only">資料の案内役：</span>
          {NoticeIcon ? (
            <div className="flex gap-2">
              <NoticeIcon
                aria-hidden="true"
                className="mt-1 size-5 shrink-0 text-mirai-text-secondary"
              />
              <Paragraphs text={answer.text} />
            </div>
          ) : (
            <Paragraphs text={answer.text} />
          )}
        </div>
        <SourceCards
          heading="根拠にした区の資料（資料の文のまま）"
          sources={answer.sources}
          documents={topic.documents}
        />
        <SourceCards
          heading="近い内容がありそうな箇所（資料の文のまま）"
          sources={answer.related}
          documents={topic.documents}
        />
        {needsContact && <Contacts topic={topic} />}
      </div>
    </div>
  );
}

/** 資料を探して、答えを作っているあいだの表示。 */
export function Thinking() {
  return (
    <div className="flex items-center gap-2">
      <Guide size={40} />
      <div className="flex items-center gap-2 rounded-3xl rounded-tl-lg bg-mirai-surface p-4">
        {TYPING_DELAYS.map((delay) => (
          <span
            key={delay}
            aria-hidden="true"
            className={cn(
              "size-2 animate-dialogue-typing rounded-full bg-primary-accent",
              delay
            )}
          />
        ))}
        <span
          className="pl-2 text-xs font-bold text-mirai-text-secondary"
          aria-live="polite"
        >
          区の資料を読んでいます…
        </span>
      </div>
    </div>
  );
}
