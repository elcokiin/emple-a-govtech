import type { ComponentProps } from "react";
import { cn } from "cn";
import { LightbulbIcon } from "lucide-react";

/** "¿Sabías que…?" Opens one short fact. Never publish a fact without its source. */
function FactChip({ className, children, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      data-slot="fact-chip"
      type={type}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-3xl border-2 border-info-border bg-info px-3.5 py-2 text-left text-[0.9375rem] leading-snug font-semibold text-info-foreground focus-ring hover:border-info-foreground",
        className,
      )}
      {...props}
    >
      <LightbulbIcon aria-hidden="true" className="size-4.5 shrink-0" />
      {children}
    </button>
  );
}

export { FactChip };
