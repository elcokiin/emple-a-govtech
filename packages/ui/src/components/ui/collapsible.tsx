import type { ComponentProps } from "react";
import {
  CollapsiblePanel as CollapsiblePanelPrimitive,
  Collapsible as CollapsiblePrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible";
import { cn } from "cn";

function Collapsible({ className, ...props }: ComponentProps<typeof CollapsiblePrimitive>) {
  return (
    <CollapsiblePrimitive
      data-slot="collapsible"
      className={cn("rounded-xl border border-border bg-sunken/70", className)}
      {...props}
    />
  );
}

function CollapsibleTrigger({
  className,
  ...props
}: ComponentProps<typeof CollapsibleTriggerPrimitive>) {
  return (
    <CollapsibleTriggerPrimitive
      data-slot="collapsible-trigger"
      className={cn(
        "flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold text-foreground transition-colors focus-ring hover:bg-sunken [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:transition-transform [&>svg]:duration-150 data-open:[&>svg]:rotate-180",
        className,
      )}
      {...props}
    />
  );
}

function CollapsibleContent({
  className,
  ...props
}: ComponentProps<typeof CollapsiblePanelPrimitive>) {
  return (
    <CollapsiblePanelPrimitive
      data-slot="collapsible-content"
      className={cn("border-t border-border/70 px-3.5 py-3 text-sm", className)}
      {...props}
    />
  );
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger };
