import type { ComponentProps } from "react";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

type StepsProps = Omit<ComponentProps<"ol">, "children"> & {
  readonly steps: readonly string[];
  /** Zero-based index of the current step. */
  readonly current: number;
  /** Optional handler to jump back to an already-completed step. */
  readonly onStepSelect?: ((index: number) => void) | undefined;
};

function Steps({ steps, current, onStepSelect, className, ...props }: StepsProps) {
  return (
    <ol
      data-slot="steps"
      className={cn("flex flex-wrap items-center gap-y-2", className)}
      {...props}
    >
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const clickable = done && onStepSelect !== undefined;
        const badge = (
          <span
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-colors",
              done && "bg-good-foreground text-primary-foreground",
              active && "bg-foreground text-background",
              !done && !active && "border-2 border-input bg-background text-muted-foreground",
            )}
          >
            {done ? (
              <CheckIcon aria-label="Terminado:" className="size-3.5" strokeWidth={3} />
            ) : (
              String(index + 1)
            )}
          </span>
        );
        const labelClass = cn(
          "text-sm leading-tight",
          active && "font-extrabold text-foreground",
          done && "font-bold text-foreground",
          !done && !active && "font-medium text-muted-foreground",
        );

        return (
          <li
            key={step}
            aria-current={active ? "step" : undefined}
            className={cn("flex items-center", index < steps.length - 1 && "flex-1")}
          >
            {clickable ? (
              <button
                type="button"
                onClick={() => onStepSelect(index)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2 py-1 text-left transition-colors focus-ring hover:bg-sunken"
              >
                {badge}
                <span className={cn(labelClass, "underline-offset-4 hover:underline")}>{step}</span>
              </button>
            ) : (
              <span
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-xl px-2 py-1",
                  active && "bg-card ring-1 ring-border",
                )}
              >
                {badge}
                <span className={labelClass}>{step}</span>
              </span>
            )}
            {index < steps.length - 1 ? (
              <span
                aria-hidden="true"
                className={cn(
                  "mx-2 hidden h-0.5 min-w-6 flex-1 rounded-full sm:block",
                  done ? "bg-good-foreground" : "bg-border",
                )}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export { Steps };
