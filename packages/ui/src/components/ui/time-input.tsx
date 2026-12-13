import type { ComponentProps } from "react";
import { TimeInput as TimeInputPrimitive, TimeInputSegment } from "@ui-sdk/react/time-input";
import { cn } from "cn";

/**
 * A time typed in hour and minute segments and read back as a 24-hour `"HH:mm"` string, or
 * `null` while empty. Twenty-four hours by default: a schedule compares `"09:00"` and `"14:30"`
 * as text, which AM/PM would break.
 */
function TimeInput({
  className,
  locale = "es-CO",
  hourCycle = 24,
  ...props
}: ComponentProps<typeof TimeInputPrimitive>) {
  return (
    <TimeInputPrimitive
      data-slot="time-input"
      locale={locale}
      hourCycle={hourCycle}
      className={cn(
        "flex h-12 w-full min-w-0 items-center gap-0.5 rounded-xl border-2 border-input bg-background px-3.5 text-base text-foreground shadow-xs transition-colors select-none hover:border-control hover:bg-card focus-within:border-control has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-sunken data-disabled:text-muted-foreground data-invalid:border-danger-foreground [&_input]:min-w-0 [&_input]:flex-1 [&_input]:rounded-md [&_input]:bg-transparent [&_input]:text-center [&_input]:tabular-nums [&_input]:outline-none [&_input]:placeholder:text-muted-foreground/50 [&_input:focus]:bg-sunken [&_[data-type=literal]]:shrink-0 [&_[data-type=literal]]:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { TimeInput, TimeInputSegment };
