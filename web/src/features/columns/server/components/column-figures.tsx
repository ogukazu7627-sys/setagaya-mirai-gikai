import "server-only";

import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import type { BlockOf } from "../../shared/types";
import { withUniqueKeys } from "../../shared/utils/with-unique-keys";

/** いちばん高い棒の高さ（px）。上に数字を置く分を、図の高さ（256px）から引いてある */
const TALLEST_BAR_HEIGHT = 224;

function Figure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="my-10 rounded-2xl border border-mirai-border-soft p-6">
      <figcaption className="mb-2 text-sm leading-6 font-bold text-primary-strong [word-break:auto-phrase]">
        {title}
      </figcaption>
      {children}
    </figure>
  );
}

function FigureLead({ children }: { children: string }) {
  return (
    <p className="mb-6 text-[17px] leading-7 font-bold [word-break:auto-phrase]">
      {children}
    </p>
  );
}

function FigureNote({ children }: { children: string }) {
  return (
    <p className="mt-4 text-xs leading-5 text-mirai-text-muted">{children}</p>
  );
}

const BAR_VALUE_CLASS_NAME = {
  built: "text-sm md:text-[15px]",
  alt: "text-sm md:text-[15px]",
  plan: "text-[17px] text-primary-strong",
} as const;

const BAR_FILL_CLASS_NAME = {
  built: "bg-gray-300",
  alt: "border-2 border-b-0 border-dashed border-mirai-border-light bg-white",
  plan: "border-2 border-b-0 border-dashed border-primary-strong bg-mirai-sky",
} as const;

export function ColumnBarsFigure({ block }: { block: BlockOf<"bars"> }) {
  const tallest = Math.max(...block.bars.map((bar) => bar.amount));
  const description = `${block.title}。${block.bars
    .map((bar) => `${bar.label}は${bar.value}`)
    .join("、")}`;

  return (
    <Figure title={block.title}>
      {block.lead ? <FigureLead>{block.lead}</FigureLead> : null}
      <div
        role="img"
        aria-label={description}
        className="flex h-64 items-end gap-2 border-b-2 border-mirai-text"
      >
        {withUniqueKeys(block.bars, (bar) => bar.label).map(
          ({ key, item: bar }) => (
            <div
              key={key}
              className="flex min-w-0 flex-1 flex-col items-center justify-end"
            >
              <b
                className={`mb-1 leading-5 whitespace-nowrap ${BAR_VALUE_CLASS_NAME[bar.style]}`}
              >
                {bar.value}
              </b>
              <i
                className={`block w-full max-w-16 rounded-t ${BAR_FILL_CLASS_NAME[bar.style]}`}
                style={{
                  height: Math.round(
                    (bar.amount / tallest) * TALLEST_BAR_HEIGHT
                  ),
                }}
              />
            </div>
          )
        )}
      </div>
      <div aria-hidden="true" className="flex gap-2 pt-2">
        {withUniqueKeys(block.bars, (bar) => bar.label).map(
          ({ key, item: bar }) => (
            <span
              key={key}
              className={`min-w-0 flex-1 text-center text-[11px] leading-4 [word-break:auto-phrase] md:text-xs md:leading-[18px] ${
                bar.style === "plan"
                  ? "font-bold text-primary-strong"
                  : "text-mirai-text-secondary"
              }`}
            >
              {bar.label}
            </span>
          )
        )}
      </div>
      {block.note ? <FigureNote>{block.note}</FigureNote> : null}
    </Figure>
  );
}

export function ColumnRolesFigure({ block }: { block: BlockOf<"roles"> }) {
  return (
    <Figure title={block.title}>
      <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-4">
        {withUniqueKeys(block.roles, (role) => role.name).map(
          ({ key, item: role }) => (
            <div
              key={key}
              className="grid grid-cols-[112px_1fr] items-start gap-4 rounded-xl bg-mirai-surface-gray p-4 md:block"
            >
              <b className="block text-[15px] leading-6">{role.name}</b>
              <span className="block text-[13px] leading-6 text-mirai-text-secondary md:mt-1 md:leading-[22px]">
                {role.description}
              </span>
            </div>
          )
        )}
      </div>
      {block.routes.length > 0 ? (
        <div className="mt-4 rounded-xl bg-mirai-sky-soft p-4">
          <p className="text-[13px] leading-[22px] font-bold text-primary-strong">
            {block.routesTitle}
          </p>
          <ul className="mt-2 grid gap-1">
            {withUniqueKeys(block.routes, (route) => route.name).map(
              ({ key, item: route }) => (
                <li
                  key={key}
                  className="flex items-center gap-1 text-[15px] leading-[26px]"
                >
                  <b className="min-w-16">{route.name}</b>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-mirai-text-muted"
                  />
                  <span>{route.description}</span>
                </li>
              )
            )}
          </ul>
        </div>
      ) : null}
    </Figure>
  );
}

export function ColumnRatioFigure({ block }: { block: BlockOf<"ratio"> }) {
  const dots = Array.from({ length: block.total }, (_, index) => ({
    id: `dot-${index}`,
    filled: index < block.filled,
  }));

  return (
    <Figure title={block.title}>
      <p className="text-[44px] leading-[56px] font-extrabold tracking-[0.01em] text-primary-strong">
        {block.figure}
        <small className="ml-1 text-[16px] font-bold text-mirai-text">
          {block.unit}
        </small>
      </p>
      <div
        role="img"
        aria-label={`${block.total}個のうち${block.filled}個が塗られている`}
        className="mt-6 mb-3 grid grid-cols-10 gap-2"
      >
        {dots.map((dot) => (
          <i
            key={dot.id}
            className={`aspect-square rounded-md ${
              dot.filled ? "bg-primary-strong" : "bg-mirai-sky"
            }`}
          />
        ))}
      </div>
      <p className="text-[15px] leading-[26px] font-bold [word-break:auto-phrase]">
        {block.statement}
      </p>
      {block.note ? <FigureNote>{block.note}</FigureNote> : null}
    </Figure>
  );
}

export function ColumnTargetsFigure({ block }: { block: BlockOf<"targets"> }) {
  const currentIndex = block.targets.length - 1;

  return (
    <Figure title={block.title}>
      {block.lead ? <FigureLead>{block.lead}</FigureLead> : null}
      <ol className="flex flex-wrap items-center gap-2">
        {withUniqueKeys(block.targets, (target) => target).map(
          ({ key, item: target }, index) => (
            <li key={key} className="flex items-center gap-2">
              {index === currentIndex ? (
                <span className="rounded-full bg-primary-strong px-3 py-1 text-sm leading-6 font-bold text-white">
                  {target}
                </span>
              ) : (
                <>
                  <s className="rounded-full bg-mirai-surface-gray px-3 py-1 text-sm leading-6 text-mirai-text-muted">
                    {target}
                  </s>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-mirai-text-muted"
                  />
                </>
              )}
            </li>
          )
        )}
      </ol>
    </Figure>
  );
}

const STEP_DOT_CLASS_NAME = {
  done: "before:top-2 before:left-0 before:size-3 before:bg-primary-strong",
  // これからの予定は、ひとまわり大きい白抜きの丸にする（線の中心にそろえる）
  next: "before:top-1.5 before:-left-0.5 before:size-4 before:border-2 before:border-primary-strong before:bg-white",
} as const;

export function ColumnStepsFigure({ block }: { block: BlockOf<"steps"> }) {
  return (
    <Figure title={block.title}>
      <ol>
        {withUniqueKeys(block.steps, (step) => `${step.time}-${step.text}`).map(
          ({ key, item: step }) =>
            step.kind === "now" ? (
              <li
                key={key}
                className="relative pb-6 after:absolute after:top-0 after:-bottom-1 after:left-[5px] after:w-0.5 after:bg-mirai-border-soft after:content-['']"
              >
                <em className="relative z-10 ml-6 inline-block rounded-full bg-primary-strong px-4 py-1 text-[13px] leading-6 font-bold text-white not-italic">
                  {step.time}　{step.text}
                </em>
              </li>
            ) : (
              <li
                key={key}
                className={`relative pb-6 pl-8 before:absolute before:z-10 before:rounded-full before:content-[''] after:absolute after:top-6 after:-bottom-1 after:left-[5px] after:w-0.5 after:bg-mirai-border-soft after:content-[''] last:pb-0 last:after:hidden ${STEP_DOT_CLASS_NAME[step.kind]}`}
              >
                <span className="block text-xs leading-5 font-bold text-mirai-text-muted">
                  {step.time}
                </span>
                <span className="block text-[15px] leading-[26px]">
                  {step.text}
                  {step.tag ? (
                    <i className="ml-2 inline-block rounded-full border border-mirai-border px-2 align-[2px] text-[11px] leading-[18px] text-mirai-text-muted not-italic">
                      {step.tag}
                    </i>
                  ) : null}
                </span>
              </li>
            )
        )}
      </ol>
    </Figure>
  );
}
