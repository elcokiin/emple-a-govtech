import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-transparent text-center text-base leading-tight font-extrabold transition-colors select-none focus-ring disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-muted-foreground aria-invalid:border-danger-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover active:border-primary-active active:bg-primary-active",
        outline:
          "border-control bg-transparent text-foreground hover:bg-sunken active:bg-border aria-expanded:bg-sunken aria-pressed:bg-foreground aria-pressed:text-background",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-border active:bg-border aria-expanded:bg-border",
        ghost: "text-foreground hover:bg-sunken active:bg-border aria-expanded:bg-sunken",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground hover:border-primary-hover hover:bg-primary-hover",
        link: "text-info-foreground underline underline-offset-4 hover:decoration-2",
      },
      size: {
        default: "min-h-12 gap-2 px-4 py-2.5",
        xs: "min-h-8 gap-1 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-4",
        sm: "min-h-11 gap-1.5 px-3 py-2",
        lg: "min-h-14 gap-2 px-6 text-lg",
        icon: "size-12 [&_svg:not([class*='size-'])]:size-6",
        "icon-xs": "size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-11",
        "icon-lg": "size-14 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ComponentProps<typeof ButtonPrimitive> & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive className={cn(buttonVariants({ variant, size, className }))} {...props} />
  );
}

export { Button, buttonVariants };
