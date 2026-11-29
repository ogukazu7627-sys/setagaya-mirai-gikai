import { cn } from "@/lib/utils";

const STEPS = ["話す", "相手の気持ちを言葉にする", "歩み寄りを探す"] as const;

/** いま3つの歩みのどこにいるか。 */
export function DialogueSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label="対話の進み具合">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const state =
          step === current ? "current" : step < current ? "done" : "todo";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2",
              state === "current" ? "flex-1" : "shrink-0"
            )}
          >
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full font-bold",
                state === "current" && "bg-primary-strong text-white",
                state === "done" && "bg-mirai-surface-muted text-mirai-text",
                state === "todo" &&
                  "border border-mirai-border text-mirai-text-muted"
              )}
            >
              {step}
            </span>
            <span
              className={cn(
                "truncate",
                state === "current"
                  ? "font-bold text-mirai-text"
                  : "sr-only text-mirai-text-muted"
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
