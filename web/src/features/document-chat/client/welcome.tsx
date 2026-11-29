import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  FileSearch,
  type LucideIcon,
  MessageCircleQuestion,
  Quote,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  IconBadge,
  PAGE_HEADING,
} from "@/features/stance-dialogue/client/dialogue-ui";
import type {
  DocumentChatStatusItem,
  DocumentChatTopic,
} from "../shared/types";

const PROMISES: readonly { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileSearch,
    title: "区の資料だけを読んで答えます",
    body: "AIに渡すのは、区が公開した資料の文だけ。ネットの情報は使いません。",
  },
  {
    icon: Quote,
    title: "答えに、資料の文とページを付けます",
    body: "AIの答えと資料の文を、その場で読み比べて確かめられます。",
  },
  {
    icon: BookOpenCheck,
    title: "見つからないときは、そう言います",
    body: "推測で埋めません。賛成・反対の意見や、これからの予想も言いません。",
  },
];

/** まだ何も聞いていないときの画面。何のAIかと、聞けることの例を見せる。 */
export function Welcome({
  topic,
  status,
  disabled,
  onAsk,
}: {
  topic: DocumentChatTopic;
  status: readonly DocumentChatStatusItem[];
  disabled: boolean;
  onAsk: (question: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Image
          src="/img/document-chat/hero.svg"
          alt=""
          width={640}
          height={320}
          priority
          className="w-full animate-dialogue-pop rounded-3xl"
        />
        <div className="space-y-2">
          <p className="text-xs font-bold leading-6 text-primary-strong">
            {topic.title}
          </p>
          <h1 className={PAGE_HEADING}>区の資料に、きいてみよう</h1>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            {topic.lead}
          </p>
        </div>
      </div>

      <ul className="space-y-4">
        {PROMISES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex items-start gap-4">
            <IconBadge className="bg-dialogue-me-bg text-primary-strong">
              <Icon className="size-6" />
            </IconBadge>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold leading-6 text-mirai-text">
                {title}
              </p>
              <p className="text-xs leading-6 text-mirai-text-secondary">
                {body}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {status.length > 0 && (
        <section className="space-y-2 rounded-3xl bg-mirai-surface p-4">
          <h2 className="flex items-center gap-2 text-xs font-bold text-mirai-text-secondary">
            <CalendarClock aria-hidden="true" className="size-4" />
            いまの動き（区の資料より）
          </h2>
          <dl className="space-y-2">
            {status.map((item) => (
              <div key={item.label} className="space-y-1">
                <dt className="text-xs font-bold text-primary-strong">
                  {item.label}
                </dt>
                <dd className="text-sm leading-7 text-mirai-text">
                  {item.body}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-xs font-bold text-mirai-text-secondary">
          <MessageCircleQuestion aria-hidden="true" className="size-4" />
          たとえば、こんなことを聞けます
        </h2>
        <ul className="space-y-2">
          {topic.suggestions.map((suggestion) => (
            <li key={suggestion}>
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={() => onAsk(suggestion)}
                className="h-auto min-h-12 w-full justify-between gap-4 whitespace-normal rounded-3xl bg-white px-4 py-2 text-left text-sm font-bold text-primary-strong ring-2 ring-dialogue-me-bg hover:bg-dialogue-me-bg hover:text-primary-strong"
              >
                {suggestion}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
