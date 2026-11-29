import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["話す", "相手の気持ち", "歩み寄り"] as const;

/** いま3つの歩みのどこにいるか。 */
export function DialogueSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="対話の進み具合">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const state =
          step === current ? "current" : step < current ? "done" : "todo";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className="space-y-2"
          >
            <span
              aria-hidden="true"
              className={cn(
                "block h-2 rounded-full",
                state === "todo" ? "bg-white" : "bg-primary-strong"
              )}
            />
            <span
              className={cn(
                "flex items-center gap-1 text-xs",
                state === "current"
                  ? "font-bold text-primary-strong"
                  : "text-mirai-text-secondary"
              )}
            >
              {state === "done" ? (
                <>
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                  <span className="sr-only">済み：</span>
                </>
              ) : (
                <span>{step}.</span>
              )}
              <span>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
