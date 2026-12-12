import type { ComponentProps } from "react";
import { cn } from "cn";

function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-3 text-base leading-snug font-semibold has-disabled:cursor-not-allowed has-disabled:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
