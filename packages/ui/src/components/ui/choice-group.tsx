import type { ComponentProps } from "react";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

/** A question with a few visible answers. Use `type="checkbox"` on `Choice` to allow several. */
function ChoiceGroup({
  legend,
  note,
  className,
  children,
  ...props
}: ComponentProps<"fieldset"> & { legend: string; note?: string }) {
  return (
    <fieldset data-slot="choice-group" className={cn("min-w-0", className)} {...props}>
      <legend className="mb-1.5 text-sm leading-snug font-bold text-foreground">{legend}</legend>
      {note === undefined ? null : <p className="mb-3 text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </fieldset>
  );
}

function Choice({
  className,
  children,
  type = "radio",
  ...props
}: Omit<ComponentProps<"input">, "type"> & { type?: "radio" | "checkbox" }) {
  return (
    <label
      data-slot="choice"
      className={cn(
        "group/choice relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 border-input bg-background px-3.5 py-2 text-sm leading-tight font-semibold text-foreground shadow-xs transition-colors hover:border-control hover:bg-card has-checked:border-foreground has-checked:bg-foreground has-checked:font-bold has-checked:text-background has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        className,
      )}
    >
      <input type={type} className="peer absolute inset-0 cursor-pointer opacity-0" {...props} />
      <CheckIcon
        aria-hidden="true"
        strokeWidth={3}
        className="hidden size-4 shrink-0 peer-checked:inline-block"
      />
      <span>{children}</span>
    </label>
  );
}

export { Choice, ChoiceGroup };
