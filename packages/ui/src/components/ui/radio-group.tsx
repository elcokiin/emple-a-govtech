import type { ComponentProps } from "react";
import { Radio, RadioGroup as RadioGroupPrimitive, RadioIndicator } from "@ui-sdk/react/radio";
import { cn } from "cn";

function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive>) {
  return <RadioGroupPrimitive className={cn("grid w-full gap-1", className)} {...props} />;
}

function RadioGroupItem({ className, ...props }: ComponentProps<typeof Radio>) {
  return (
    <Radio
      className={cn(
        "peer relative flex size-6 shrink-0 cursor-pointer items-center justify-center border-2 border-control bg-background transition-colors focus-ring after:absolute after:-inset-3 disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken aria-invalid:border-danger-foreground data-checked:bg-foreground data-checked:text-background rounded-full",
        className,
      )}
      {...props}
    >
      <RadioIndicator className="grid place-content-center">
        <span className="size-2 rounded-full bg-background" />
      </RadioIndicator>
    </Radio>
  );
}

export { RadioGroup, RadioGroupItem };
