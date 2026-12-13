import type { ComponentProps } from "react";
import { cn } from "cn";

function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-snug font-bold text-foreground has-disabled:cursor-not-allowed has-disabled:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
