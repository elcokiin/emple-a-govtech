import type { ComponentProps } from "react";
import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive>) {
  return (
    <CheckboxPrimitive
      className={cn(
        "peer relative flex size-6 shrink-0 cursor-pointer items-center justify-center border-2 border-control bg-background transition-colors focus-ring after:absolute after:-inset-3 disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken aria-invalid:border-danger-foreground data-checked:bg-foreground data-checked:text-background rounded-md",
        className,
      )}
      {...props}
    >
      <CheckboxIndicator className="grid place-content-center text-current">
        <CheckIcon className="size-4" strokeWidth={4} />
      </CheckboxIndicator>
    </CheckboxPrimitive>
  );
}

export { Checkbox };
