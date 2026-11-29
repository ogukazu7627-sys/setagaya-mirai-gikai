"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Bot,
  Clock,
  Heart,
  type LucideIcon,
  MousePointerClick,
  Save,
  Send,
  Wrench,
} from "lucide-react";
import Image from "next/image";
import {
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  type ConsentIcon,
  STANCE_DIALOGUE_CONSENT_ITEMS,
  STANCE_DIALOGUE_DISCLAIMER,
} from "../shared/consent";
import type { DialogueTopic } from "../shared/types";
import { Buddy } from "./buddy";
import {
  Chip,
  DialogueShell,
  ErrorNote,
  HEADING_WRAP,
  IconBadge,
  PAGE_HEADING,
  SoftCard,
} from "./dialogue-ui";

/** 入口の3ページ。これは何か → どう進むか → 確かめて始める。 */
const PAGES = ["about", "flow", "consent"] as const;

const FLOW: readonly { title: string; body: string; mark: ReactNode }[] = [
  {
    title: "立場を選ぶ",
    body: "賛成か反対かを、4段階から選びます。",
    mark: (
      <IconBadge className="bg-dialogue-me-bg text-primary-strong">
        <MousePointerClick className="size-6" />
      </IconBadge>
    ),
  },
  {
    title: "向こう側のAIと話す",
    body: "あなたと反対の側の声を預かるAIが相手です。",
    mark: (
      <span className="flex w-12 shrink-0 items-center">
        <Buddy who="for" size={32} />
        <Buddy who="against" size={32} className="-ml-4" />
      </span>
    ),
  },
  {
    title: "相手の気持ちを言葉にする",
    body: "向こう側が守りたいものを、あなたの言葉で書きます。",
    mark: (
      <IconBadge className="bg-dialogue-me-bg text-primary-strong">
        <Heart className="size-6" />
      </IconBadge>
    ),
  },
  {
    title: "歩み寄れる点を探す",
    body: "実際に出ている案から選びます。「歩み寄れない」も選べます。",
    mark: <Buddy who="bridge" size={48} />,
  },
];

const CONSENT_ICON: Record<ConsentIcon, LucideIcon> = {
  save: Save,
  use: Wrench,
  send: Send,
  ai: Bot,
};

type HeadingRef = Ref<HTMLHeadingElement>;

/** いま何ページめかを、3本の線で見せる。 */
function PageBars({ page }: { page: number }) {
  return (
    <div className="space-y-2 px-2">
      <p className="sr-only" aria-live="polite">
        {PAGES.length}ページのうち{page + 1}ページめ
      </p>
      <div aria-hidden="true" className="flex gap-2">
        {PAGES.map((name, index) => (
          <span
            key={name}
            className={cn(
              "h-2 flex-1 rounded-full transition-colors",
              index <= page ? "bg-primary-strong" : "bg-white"
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** 1ページめ：これは何か。 */
function AboutPage({
  topic,
  headingRef,
}: {
  topic: DialogueTopic;
  headingRef: HeadingRef;
}) {
  return (
    <SoftCard className="overflow-hidden p-0">
      <Image
        src="/img/stance-dialogue/hero.svg"
        alt=""
        width={640}
        height={400}
        priority
        className="aspect-[2/1] w-full object-cover"
      />
      <div className="space-y-4 p-6">
        <Chip className="bg-primary-strong text-white">立場をこえる対話</Chip>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-bold leading-snug text-mirai-text outline-none"
        >
          向こう側と、
          <br />
          話してみる。
        </h1>
        <p className="text-sm font-bold text-mirai-text-secondary">
          {topic.title}
        </p>
        <p className="text-base leading-7 text-mirai-text">
          賛成か反対かを選ぶと、あえて反対の側の声を預かるAIが相手になります。相手が何を大事にしているかを知り、歩み寄れる点を探す対話です。
        </p>
        <ul className="flex flex-wrap gap-2">
          <li>
            <Chip className="bg-mirai-surface-grouped text-mirai-text">
              <Clock aria-hidden="true" className="size-4" />
              10分ほど
            </Chip>
          </li>
          <li>
            <Chip className="bg-mirai-surface-grouped text-mirai-text">
              <BookmarkCheck aria-hidden="true" className="size-4" />
              途中でやめても、続きから
            </Chip>
          </li>
        </ul>
      </div>
    </SoftCard>
  );
}

/** 2ページめ：どう進むか。 */
function FlowPage({ headingRef }: { headingRef: HeadingRef }) {
  return (
    <SoftCard className="space-y-6">
      <div className="space-y-4">
        <Chip className="bg-dialogue-me-bg text-primary-strong">進み方</Chip>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={cn(PAGE_HEADING, "outline-none")}
        >
          やることは、{FLOW.length}つです。
        </h1>
      </div>
      <ol>
        {FLOW.map((step, index) => (
          <li key={step.title} className="flex gap-4">
            <div className="flex flex-col items-center">
              {step.mark}
              {index < FLOW.length - 1 && (
                <span
                  aria-hidden="true"
                  className="my-2 w-0.5 flex-1 rounded-full bg-mirai-surface-muted"
                />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2 pb-6 pt-2">
              <h2
                className={cn(
                  "text-base font-bold leading-7 text-mirai-text",
                  HEADING_WRAP
                )}
              >
                {step.title}
              </h2>
              <p className="text-sm leading-7 text-mirai-text-secondary">
                {step.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="rounded-3xl bg-mirai-surface p-4 text-sm leading-7 text-mirai-text">
        言い負かすための対話ではありません。立場を変えるよう求めることもありません。
      </p>
    </SoftCard>
  );
}

/** 3ページめ：保存の扱いを確かめて、印をつける。 */
function ConsentPage({
  headingRef,
  agreed,
  onAgreedChange,
}: {
  headingRef: HeadingRef;
  agreed: boolean;
  onAgreedChange: (agreed: boolean) => void;
}) {
  const consentId = useId();
  return (
    <SoftCard className="space-y-6">
      <div className="space-y-4">
        <Chip className="bg-dialogue-me-bg text-primary-strong">
          確かめること
        </Chip>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={cn(PAGE_HEADING, "outline-none")}
        >
          始める前に、{STANCE_DIALOGUE_CONSENT_ITEMS.length}つだけ。
        </h1>
      </div>
      <ul className="space-y-4">
        {STANCE_DIALOGUE_CONSENT_ITEMS.map((item) => {
          const Icon = CONSENT_ICON[item.icon];
          return (
            <li key={item.title} className="flex gap-4">
              <IconBadge className="size-10 bg-mirai-surface-grouped text-primary-strong">
                <Icon className="size-5" />
              </IconBadge>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-base font-bold leading-7 text-mirai-text">
                  {item.title}
                </p>
                <p className="text-sm leading-6 text-mirai-text-secondary">
                  {item.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="rounded-3xl bg-dialogue-bridge-bg p-4 text-sm font-bold leading-7 text-mirai-text">
        {STANCE_DIALOGUE_DISCLAIMER}
      </p>
      <label
        htmlFor={consentId}
        className={cn(
          "flex cursor-pointer items-center gap-4 rounded-3xl border-2 p-4 text-base font-bold text-mirai-text transition-colors",
          agreed
            ? "border-primary-accent bg-dialogue-me-bg"
            : "border-mirai-border bg-white"
        )}
      >
        <input
          id={consentId}
          type="checkbox"
          checked={agreed}
          onChange={(event) => onAgreedChange(event.target.checked)}
          className="size-6 shrink-0 accent-primary-strong"
        />
        上の内容を確認しました
      </label>
    </SoftCard>
  );
}

/**
 * 入口。何をするのかを、3ページで少しずつ読んでもらう。
 * 1ページめ＝これは何か、2ページめ＝どう進むか、3ページめ＝保存の扱いを確かめて始める。
 */
export function DialogueIntro({
  topic,
  error,
  onStart,
}: {
  topic: DialogueTopic;
  /** 続きの読みこみに失敗したときの文面。 */
  error: string | null;
  onStart: () => void;
}) {
  const [page, setPage] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: ページをめくったときだけ、先頭へ戻して見出しから読めるようにする
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [page]);

  const turn = (next: number) => {
    moved.current = true;
    setPage(next);
  };
  const name = PAGES[page];

  return (
    <DialogueShell>
      <PageBars page={page} />

      {name === "about" && <AboutPage topic={topic} headingRef={headingRef} />}
      {name === "flow" && <FlowPage headingRef={headingRef} />}
      {name === "consent" && (
        <ConsentPage
          headingRef={headingRef}
          agreed={agreed}
          onAgreedChange={setAgreed}
        />
      )}

      <div className="space-y-4">
        <ErrorNote message={error} />
        <div className="flex gap-4">
          {page > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => turn(page - 1)}
              className="h-14 border-mirai-border px-6 text-base"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              もどる
            </Button>
          )}
          {page < PAGES.length - 1 ? (
            <Button
              type="button"
              onClick={() => turn(page + 1)}
              className="h-14 flex-1 text-base"
            >
              次へ
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!agreed}
              onClick={onStart}
              className="h-14 flex-1 text-base"
            >
              立場を選ぶ
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </DialogueShell>
  );
}
