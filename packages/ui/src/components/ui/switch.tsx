import type { ComponentProps } from "react";
import { Switch as SwitchPrimitive, SwitchThumb } from "@ui-sdk/react/switch";
import { cn } from "cn";

function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive>) {
  return (
    <SwitchPrimitive
      className={cn(
        "peer relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-control bg-background px-0.5 transition-colors focus-ring after:absolute after:-inset-2 data-checked:bg-foreground data-disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-sunken",
        className,
      )}
      {...props}
    >
      <SwitchThumb className="pointer-events-none block size-4 rounded-full bg-foreground transition-transform data-checked:translate-x-6 data-checked:bg-background" />
    </SwitchPrimitive>
  );
}

export { Switch };
