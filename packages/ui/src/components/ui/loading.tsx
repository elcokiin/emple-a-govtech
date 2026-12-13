import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Spinner } from "./spinner.tsx";

const loadingBarIndicatorVariants = cva(
  "h-full w-2/5 rounded-full motion-safe:animate-indeterminate motion-reduce:w-full motion-reduce:opacity-60",
  {
    variants: {
      variant: {
        brand: "bg-brand",
        primary: "bg-primary",
        default: "bg-foreground",
      },
    },
    defaultVariants: {
      variant: "brand",
    },
  },
);

function LoadingBar({
  className,
  variant = "brand",
  label = "Cargando",
  ...props
}: ComponentProps<"div"> &
  VariantProps<typeof loadingBarIndicatorVariants> & {
    label?: string;
  }) {
  return (
    <div
      data-slot="loading-bar"
      role="progressbar"
      aria-label={label}
      aria-busy="true"
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-sunken ring-1 ring-border/60",
        className,
      )}
      {...props}
    >
      <div className={cn(loadingBarIndicatorVariants({ variant }))} />
    </div>
  );
}

const loadingStateVariants = cva("grid place-items-center text-center", {
  variants: {
    variant: {
      screen: "min-h-svh w-full bg-background px-6 py-12 text-foreground",
      card: "w-full rounded-2xl border border-border bg-card px-6 py-10 text-card-foreground shadow-xs",
      inline: "w-full rounded-xl border border-border bg-card/70 px-5 py-5 text-card-foreground",
    },
  },
  defaultVariants: {
    variant: "card",
  },
});

function LoadingState({
  title,
  description,
  eyebrow,
  visual,
  showBar = true,
  barVariant = "brand",
  variant = "card",
  className,
  children,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  visual?: ReactNode;
  showBar?: boolean;
  barVariant?: VariantProps<typeof loadingBarIndicatorVariants>["variant"];
  variant?: VariantProps<typeof loadingStateVariants>["variant"];
  className?: string;
  children?: ReactNode;
}) {
  const inline = variant === "inline";

  return (
    <div
      data-slot="loading-state"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(loadingStateVariants({ variant }), className)}
    >
      <div
        className={cn(
          "grid w-full justify-items-center",
          inline ? "max-w-md gap-3" : "max-w-sm gap-4",
        )}
      >
        {visual !== undefined ? (
          visual
        ) : (
          <div
            aria-hidden="true"
            className={cn(
              "grid place-items-center rounded-full border-2 border-border bg-background text-foreground shadow-xs",
              inline ? "size-11" : "size-14",
            )}
          >
            <Spinner size={inline ? "default" : "lg"} className="text-foreground" />
          </div>
        )}

        <div className="grid gap-1">
          {eyebrow === undefined ? null : (
            <p className="text-xs font-extrabold tracking-widest text-muted-foreground uppercase">
              {eyebrow}
            </p>
          )}
          <p className={cn("font-extrabold tracking-tight", inline ? "text-base" : "text-xl")}>
            {title}
          </p>
          {description === undefined ? null : (
            <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>

        {showBar ? (
          <LoadingBar
            variant={barVariant}
            label={title}
            className={cn(inline ? "max-w-xs" : "max-w-60")}
          />
        ) : null}

        {children}
      </div>
    </div>
  );
}

export { LoadingBar, LoadingState };
