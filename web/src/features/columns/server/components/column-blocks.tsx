import "server-only";

import { ArrowRight, ExternalLink } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { BlockOf, ColumnCard } from "../../shared/types";
import type { ColumnVoice } from "../../shared/utils/build-column-document";
import { getColumnImageSrc } from "../../shared/utils/column-links";
import { withUniqueKeys } from "../../shared/utils/with-unique-keys";

/** 動画の場面（縦長の画像）の元の大きさ。表示は幅に合わせて縮む */
const SCENE_IMAGE_SIZE = { width: 540, height: 960 } as const;

/** 横長の絵（16:9）の元の大きさ。表示は幅に合わせて縮む */
const PHOTO_IMAGE_SIZE = { width: 1280, height: 720 } as const;

/** 横長の絵1枚と説明文。スマホでは左右いっぱい、パソコンでは本文の幅で角丸 */
export function ColumnPhoto({
  block,
  slug,
}: {
  block: BlockOf<"photo">;
  slug: string;
}) {
  return (
    <figure data-column-photo className="-mx-6 mt-10 md:mx-0">
      <Image
        src={getColumnImageSrc(slug, block.image.src)}
        alt={block.image.alt}
        width={PHOTO_IMAGE_SIZE.width}
        height={PHOTO_IMAGE_SIZE.height}
        sizes="(min-width: 700px) 640px, 100vw"
        className="aspect-video w-full bg-mirai-surface-gray object-cover md:rounded-xl"
      />
      {block.caption ? (
        <figcaption className="px-6 pt-2 text-xs leading-5 text-mirai-text-muted md:px-0">
          {block.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function ColumnScenes({
  block,
  slug,
}: {
  block: BlockOf<"scenes">;
  slug: string;
}) {
  return (
    <figure className="mt-10">
      {/* スマホでは横にスワイプ、パソコンでは横一列 */}
      <div className="-mx-6 flex snap-x snap-mandatory items-start gap-2 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {withUniqueKeys(block.images, (image) => image.src).map(
          ({ key, item: image }) => (
            <Image
              key={key}
              src={getColumnImageSrc(slug, image.src)}
              alt={image.alt}
              width={SCENE_IMAGE_SIZE.width}
              height={SCENE_IMAGE_SIZE.height}
              sizes="(min-width: 700px) 320px, 56vw"
              className="aspect-[9/16] h-auto w-[56%] min-w-0 flex-none snap-center rounded-xl bg-mirai-surface-gray object-cover md:w-auto md:flex-1"
            />
          )
        )}
      </div>
      {block.caption ? (
        <figcaption className="mt-2 text-xs leading-5 text-mirai-text-muted">
          {block.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

function ColumnVoiceQuote({ voice }: { voice: ColumnVoice }) {
  return (
    <figure className="rounded-lg bg-mirai-surface-gray p-6">
      <blockquote className="text-base leading-8">{voice.quote}</blockquote>
      {voice.source || voice.note ? (
        <figcaption className="mt-3 text-xs leading-5 text-mirai-text-muted">
          {voice.source ? (
            <span className="mr-2 inline-block rounded-full border border-mirai-border bg-white px-2 font-bold text-mirai-text-secondary">
              {voice.source}
            </span>
          ) : null}
          {voice.note}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function ColumnVoices({ voices }: { voices: readonly ColumnVoice[] }) {
  return (
    <div
      className={`my-8 grid gap-2 ${voices.length > 1 ? "md:grid-cols-2" : ""}`}
    >
      {withUniqueKeys(voices, (voice) => voice.quote).map(
        ({ key, item: voice }) => (
          <ColumnVoiceQuote key={key} voice={voice} />
        )
      )}
    </div>
  );
}

const CARD_CLASS_NAME =
  "relative mt-2 block rounded-xl border border-mirai-border py-4 pr-14 pl-5 transition-colors hover:border-primary-accent hover:bg-mirai-sky-soft";
const CARD_ICON_CLASS_NAME =
  "absolute top-1/2 right-5 size-5 -translate-y-1/2 text-primary-accent";

function ColumnCardLink({ card }: { card: ColumnCard }) {
  const content = (
    <>
      {card.meta ? (
        <span className="block text-xs leading-5 font-bold text-primary-strong">
          {card.meta}
        </span>
      ) : null}
      <strong className="mt-1 block text-base leading-[26px] [word-break:auto-phrase]">
        {card.title}
      </strong>
      {card.teaser ? (
        <span className="mt-1 block text-[13px] leading-[22px] text-mirai-text-muted [word-break:auto-phrase]">
          {card.teaser}
        </span>
      ) : null}
    </>
  );

  // サイトの外のページは、本文の外部リンクと同じく別のタブで開く
  if (!card.href.startsWith("/")) {
    return (
      <a
        href={card.href}
        target="_blank"
        rel="noopener noreferrer"
        className={CARD_CLASS_NAME}
      >
        {content}
        <span className="sr-only">（別のタブで開きます）</span>
        <ExternalLink aria-hidden="true" className={CARD_ICON_CLASS_NAME} />
      </a>
    );
  }

  return (
    <Link
      href={card.href as Route}
      prefetch={false}
      className={CARD_CLASS_NAME}
    >
      {content}
      <ArrowRight aria-hidden="true" className={CARD_ICON_CLASS_NAME} />
    </Link>
  );
}

function ColumnBlockLabel({ children }: { children: string }) {
  return (
    <p className="mt-10 text-[13px] leading-5 font-bold text-mirai-text-muted">
      {children}
    </p>
  );
}

export function ColumnCards({ block }: { block: BlockOf<"cards"> }) {
  return (
    <div data-column-cards>
      {block.label ? <ColumnBlockLabel>{block.label}</ColumnBlockLabel> : null}
      {withUniqueKeys(block.cards, (card) => card.href).map(
        ({ key, item: card }) => (
          <ColumnCardLink key={key} card={card} />
        )
      )}
    </div>
  );
}

export function ColumnIndex({ block }: { block: BlockOf<"index"> }) {
  return (
    <div>
      {block.label ? <ColumnBlockLabel>{block.label}</ColumnBlockLabel> : null}
      <div className="mt-4 border-t border-mirai-border-soft">
        {withUniqueKeys(block.groups, (group) => group.title).map(
          ({ key, item: group }) => (
            <details key={key} className="border-b border-mirai-border-soft">
              <summary className="flex cursor-pointer list-none justify-between gap-4 py-4 text-base leading-6 font-bold [&::-webkit-details-marker]:hidden">
                {group.title}
                <small className="shrink-0 text-[13px] font-medium text-mirai-text-muted">
                  {group.items.length}本
                </small>
              </summary>
              <ul className="pb-4">
                {withUniqueKeys(group.items, (item) => item.href).map(
                  ({ key: itemKey, item }) => (
                    <li key={itemKey}>
                      <Link
                        href={item.href as Route}
                        prefetch={false}
                        className="block py-2 text-[15px] leading-[26px] text-mirai-text hover:text-primary-strong"
                      >
                        {item.title}
                        {item.meta ? (
                          <small className="block text-xs leading-5 text-mirai-text-muted">
                            {item.meta}
                          </small>
                        ) : null}
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </details>
          )
        )}
      </div>
    </div>
  );
}

export function ColumnClosing({ block }: { block: BlockOf<"closing"> }) {
  return (
    <div className="mt-14 rounded-2xl bg-mirai-surface px-6 py-8">
      <p className="text-[19px] leading-9 font-bold [word-break:auto-phrase]">
        {block.text}
      </p>
    </div>
  );
}

export function ColumnSummary({ block }: { block: BlockOf<"summary"> }) {
  return (
    <section className="mt-10 rounded-2xl bg-mirai-sky-soft p-6">
      <h2 className="mb-4 text-sm leading-6 font-bold text-primary-strong">
        {block.title}
      </h2>
      <ol className="grid gap-4">
        {withUniqueKeys(block.items, (item) => item.lead).map(
          ({ key, item }, index) => (
            <li
              key={key}
              className="grid grid-cols-[32px_1fr] items-start gap-3"
            >
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-full bg-primary-strong text-[15px] font-bold text-white"
              >
                {index + 1}
              </span>
              <div>
                <b className="block text-[17px] leading-7 [word-break:auto-phrase]">
                  {item.lead}
                </b>
                {item.note ? (
                  <span className="block text-sm leading-6 text-mirai-text-secondary">
                    {item.note}
                  </span>
                ) : null}
              </div>
            </li>
          )
        )}
      </ol>
    </section>
  );
}
