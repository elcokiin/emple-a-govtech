import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { LoaderCircle } from "lucide-react";

const spinnerVariants = cva("shrink-0 motion-safe:animate-spin", {
  variants: {
    size: {
      xs: "size-3.5",
      sm: "size-4",
      default: "size-5",
      lg: "size-7",
      xl: "size-10",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

function Spinner({
  className,
  size = "default",
  label,
  ...props
}: Omit<ComponentProps<typeof LoaderCircle>, "size"> &
  VariantProps<typeof spinnerVariants> & {
    /** When provided, announces the spinner as a standalone status indicator. */
    label?: string;
  }) {
  if (label !== undefined) {
    return (
      <span role="status" aria-live="polite" className="inline-flex items-center justify-center">
        <LoaderCircle
          data-slot="spinner"
          aria-hidden="true"
          className={cn(spinnerVariants({ size }), className)}
          {...props}
        />
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  return (
    <LoaderCircle
      data-slot="spinner"
      aria-hidden="true"
      className={cn(spinnerVariants({ size }), className)}
      {...props}
    />
  );
}

export { Spinner, spinnerVariants };
