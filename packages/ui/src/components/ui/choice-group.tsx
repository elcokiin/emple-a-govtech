import type { ComponentProps } from "react";
import { cn } from "cn";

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
      <legend className="mb-2.5 text-xl leading-tight font-extrabold">{legend}</legend>
      {note === undefined ? null : (
        <p className="-mt-1.5 mb-2.5 text-sm text-muted-foreground">{note}</p>
      )}
      <div className="flex flex-wrap gap-2">{children}</div>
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
        "relative flex min-h-12 cursor-pointer items-center rounded-lg border-2 border-control px-3.5 py-2 leading-tight font-semibold has-checked:bg-foreground has-checked:font-extrabold has-checked:text-background has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        className,
      )}
    >
      <input type={type} className="absolute inset-0 cursor-pointer opacity-0" {...props} />
      {children}
    </label>
  );
}

export { Choice, ChoiceGroup };
