import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const appHeaderVariants = cva("grain px-4 py-4", {
  variants: {
    variant: {
      brand: "surface-brand border-b-4 border-primary",
      urgent: "surface-urgent",
    },
  },
  defaultVariants: { variant: "brand" },
});

/** `brand` opens every screen. `urgent` is only for the chat and the urgent help card. */
function AppHeader({
  className,
  variant,
  ...props
}: ComponentProps<"header"> & VariantProps<typeof appHeaderVariants>) {
  return (
    <header
      data-slot="app-header"
      className={cn(appHeaderVariants({ variant }), className)}
      {...props}
    />
  );
}

export { AppHeader, appHeaderVariants };
