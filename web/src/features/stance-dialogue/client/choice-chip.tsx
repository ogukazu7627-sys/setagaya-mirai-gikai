import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type SideTheme, UNSELECTED_CHOICE } from "./side-theme";

/** 押して選ぶ、丸い札。選ぶと、その側の色になって印がつく。 */
export function ChoiceChip({
  selected,
  theme,
  onClick,
  children,
}: {
  selected: boolean;
  theme: SideTheme;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-auto min-h-12 whitespace-normal rounded-full px-4 py-2 text-left text-sm",
        selected ? cn("ring-2", theme.selected) : UNSELECTED_CHOICE
      )}
    >
      {selected && <Check aria-hidden="true" className="size-4" />}
      {children}
    </Button>
  );
}
