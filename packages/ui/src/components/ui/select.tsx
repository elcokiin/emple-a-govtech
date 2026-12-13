import type { ComponentProps, ReactNode } from "react";
import * as SelectPrimitive from "@ui-sdk/react/select";
import { cn } from "cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

const Select = SelectPrimitive.Select;

function SelectGroup({ className, ...props }: ComponentProps<typeof SelectPrimitive.SelectGroup>) {
  return <SelectPrimitive.SelectGroup className={cn("scroll-my-1 p-1", className)} {...props} />;
}

function SelectValue({ className, ...props }: ComponentProps<typeof SelectPrimitive.SelectValue>) {
  return (
    <SelectPrimitive.SelectValue
      className={cn("flex min-w-0 flex-1 truncate text-left", className)}
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: Omit<ComponentProps<typeof SelectPrimitive.SelectTrigger>, "children"> & {
  children?: ReactNode;
  size?: "sm" | "default";
}) {
  return (
    <SelectPrimitive.SelectTrigger
      data-size={size}
      className={cn(
        "flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-input bg-background px-3.5 text-base font-medium text-foreground shadow-xs transition-colors outline-none select-none focus-ring hover:border-control hover:bg-card data-open:border-control data-placeholder:font-normal data-placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground data-[size=default]:min-h-12 data-[size=sm]:min-h-10 data-[size=sm]:text-sm *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon
        aria-hidden="true"
        className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 in-data-open:rotate-180"
      />
    </SelectPrimitive.SelectTrigger>
  );
}

function SelectContent({
  className,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: ComponentProps<typeof SelectPrimitive.SelectContent>) {
  return (
    <SelectPrimitive.SelectContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      alignItemWithTrigger={alignItemWithTrigger}
      data-align-trigger={alignItemWithTrigger}
      className={cn(
        "z-50 max-h-80 w-(--anchor-width) min-w-48 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-xl border-2 border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        className,
      )}
      {...props}
    />
  );
}

function SelectLabel({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitive.SelectGroupLabel>) {
  return (
    <SelectPrimitive.SelectGroupLabel
      className={cn(
        "px-2.5 pt-2.5 pb-1 text-xs font-extrabold tracking-wide text-muted-foreground uppercase first:pt-1.5",
        className,
      )}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof SelectPrimitive.SelectItem>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <SelectPrimitive.SelectItem
      className={cn(
        "relative flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg py-2 pr-9 pl-2.5 text-sm font-medium outline-hidden transition-colors select-none focus:bg-accent focus:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-bold data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.SelectItemText className="flex min-w-0 flex-1 items-center gap-2">
        {() => children}
      </SelectPrimitive.SelectItemText>
      <SelectPrimitive.SelectItemIndicator className="pointer-events-none absolute right-2.5 flex size-4 items-center justify-center text-foreground">
        <CheckIcon className="size-4" strokeWidth={3} />
      </SelectPrimitive.SelectItemIndicator>
    </SelectPrimitive.SelectItem>
  );
}

function SelectSeparator({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitive.SelectSeparator>) {
  return (
    <SelectPrimitive.SelectSeparator
      className={cn("pointer-events-none -mx-1 my-1.5 h-px bg-border", className)}
      {...props}
    />
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
