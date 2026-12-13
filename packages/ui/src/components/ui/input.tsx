import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@ui-sdk/react/input";
import { cn } from "cn";

function Input({ className, type, ...props }: ComponentProps<typeof InputPrimitive>) {
  return (
    <InputPrimitive
      type={type}
      className={cn(
        "h-12 w-full min-w-0 rounded-xl border-2 border-input bg-background px-3.5 text-base text-foreground shadow-xs transition-colors focus-ring placeholder:text-muted-foreground/80 hover:border-control hover:bg-card focus-visible:border-control disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
