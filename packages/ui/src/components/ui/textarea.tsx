import type { ComponentProps } from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field-sizing-content min-h-24 py-2.5 w-full min-w-0 rounded-lg border-2 border-control bg-background px-3 text-base text-foreground transition-colors focus-ring placeholder:text-muted-foreground hover:bg-card disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
