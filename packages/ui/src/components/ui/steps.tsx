import type { ComponentProps } from "react";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

type StepsProps = Omit<ComponentProps<"ol">, "children"> & {
  steps: readonly string[];
  /** Zero-based index of the current step. */
  current: number;
};

function Steps({ steps, current, className, ...props }: StepsProps) {
  return (
    <ol data-slot="steps" className={cn("flex flex-wrap gap-2", className)} {...props}>
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border-2 border-control px-3 py-0.5 text-sm font-semibold",
            index === current && "bg-brand-foreground font-extrabold text-brand",
          )}
        >
          {index < current ? (
            <CheckIcon aria-label="Terminado:" className="size-3.5" strokeWidth={3} />
          ) : null}
          {step}
        </li>
      ))}
    </ol>
  );
}

export { Steps };
