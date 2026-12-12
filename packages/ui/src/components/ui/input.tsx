import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@ui-sdk/react/input";
import { cn } from "cn";

function Input({ className, type, ...props }: ComponentProps<typeof InputPrimitive>) {
  return (
    <InputPrimitive
      type={type}
      className={cn(
        "h-12 w-full min-w-0 rounded-lg border-2 border-control bg-background px-3 text-base text-foreground transition-colors focus-ring placeholder:text-muted-foreground hover:bg-card disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
