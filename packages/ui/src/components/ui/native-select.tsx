import type { ComponentProps } from "react";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";

function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <div data-slot="native-select-wrapper" className={cn("relative w-full", className)}>
      <select
        data-slot="native-select"
        className="h-12 appearance-none pr-10 font-semibold w-full min-w-0 rounded-lg border-2 border-control bg-background px-3 text-base text-foreground transition-colors focus-ring placeholder:text-muted-foreground hover:bg-card disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground"
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2"
      />
    </div>
  );
}

function NativeSelectOption({ className, ...props }: ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  );
}

export { NativeSelect, NativeSelectOption };
