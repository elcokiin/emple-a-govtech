import type { ComponentProps, ReactNode } from "react";
import * as TooltipPrimitive from "@ui-sdk/react/tooltip";
import { cn } from "cn";

function Tooltip({ delay = 0, ...props }: ComponentProps<typeof TooltipPrimitive.Tooltip>) {
  return <TooltipPrimitive.Tooltip delay={delay} {...props} />;
}

function TooltipTrigger({ ...props }: ComponentProps<typeof TooltipPrimitive.TooltipTrigger>) {
  return <TooltipPrimitive.TooltipTrigger {...props} />;
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 6,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: Omit<ComponentProps<typeof TooltipPrimitive.TooltipContent>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <TooltipPrimitive.TooltipContent
      data-slot="tooltip-content"
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-lg bg-foreground px-3 py-2 text-sm font-bold text-background data-starting-style:opacity-0 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        className,
      )}
      {...props}
    >
      {children}
      <TooltipPrimitive.TooltipArrow className="size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground" />
    </TooltipPrimitive.TooltipContent>
  );
}

export { Tooltip, TooltipContent, TooltipTrigger };
