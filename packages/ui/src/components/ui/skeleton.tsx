import type { ComponentProps } from "react";
import { cn } from "cn";

function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("rounded-lg bg-sunken", className)}
      {...props}
    />
  );
}

export { Skeleton };
