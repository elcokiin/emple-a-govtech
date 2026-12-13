import type { ComponentProps } from "react";
import { mergeProps, renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-transparent px-3 py-0.5 text-sm leading-snug font-semibold whitespace-nowrap focus-ring [&>svg]:pointer-events-none [&>svg]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "border-border bg-sunken text-foreground",
        destructive: "border-danger-border bg-danger text-danger-foreground",
        good: "border-good-border bg-good text-good-foreground",
        improve: "border-improve-border bg-improve text-improve-foreground",
        info: "border-info-border bg-info text-info-foreground",
        outline: "border-control text-foreground",
        ghost: "text-foreground",
        link: "text-info-foreground underline underline-offset-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: ComponentProps<"span"> & { render?: RenderProp } & VariantProps<typeof badgeVariants>) {
  return renderElement(
    "span",
    mergeProps(
      { "data-slot": "badge", "data-variant": variant },
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
  );
}

export { Badge, badgeVariants };
