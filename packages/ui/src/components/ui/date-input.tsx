import type { ComponentProps } from "react";
import { DateInput as DateInputPrimitive, DateInputSegment } from "@ui-sdk/react/date-input";
import { cn } from "cn";

/**
 * A date typed in the segments the locale orders (day, month, year) and read back as an ISO
 * `"AAAA-MM-DD"` string, or `null` while empty.
 */
function DateInput({
  className,
  locale = "es-CO",
  ...props
}: ComponentProps<typeof DateInputPrimitive>) {
  return (
    <DateInputPrimitive
      data-slot="date-input"
      locale={locale}
      className={cn(
        "flex h-12 w-full min-w-0 items-center gap-0.5 rounded-xl border-2 border-input bg-background px-3.5 text-base text-foreground shadow-xs transition-colors select-none hover:border-control hover:bg-card focus-within:border-control has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-sunken data-disabled:text-muted-foreground data-invalid:border-danger-foreground [&_input]:min-w-0 [&_input]:flex-1 [&_input]:rounded-md [&_input]:bg-transparent [&_input]:text-center [&_input]:tabular-nums [&_input]:outline-none [&_input]:placeholder:text-muted-foreground/50 [&_input:focus]:bg-sunken [&_[data-type=literal]]:shrink-0 [&_[data-type=literal]]:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { DateInput, DateInputSegment };
