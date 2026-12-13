import type { ComponentProps } from "react";
import { Textarea as TextareaPrimitive } from "@ui-sdk/react/textarea";
import { cn } from "cn";

function Textarea({ className, ...props }: ComponentProps<typeof TextareaPrimitive>) {
  return (
    <TextareaPrimitive
      data-slot="textarea"
      className={cn(
        "field-sizing-content min-h-26 w-full min-w-0 rounded-xl border-2 border-input bg-background px-3.5 py-2.5 text-base text-foreground shadow-xs transition-colors focus-ring placeholder:text-muted-foreground/80 hover:border-control hover:bg-card focus-visible:border-control disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
