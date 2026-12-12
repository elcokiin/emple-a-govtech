import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { CheckIcon, InfoIcon, LightbulbIcon, TriangleAlertIcon } from "lucide-react";

const noticeVariants = cva(
  "flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-base leading-snug",
  {
    variants: {
      variant: {
        info: "border-info-border bg-info text-info-foreground",
        good: "border-good-border bg-good text-good-foreground",
        hint: "border-improve-border bg-improve text-improve-foreground",
        danger: "border-danger-border bg-danger text-danger-foreground",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

const icons = {
  info: InfoIcon,
  good: CheckIcon,
  hint: LightbulbIcon,
  danger: TriangleAlertIcon,
};

type NoticeProps = Omit<ComponentProps<"div">, "title"> &
  VariantProps<typeof noticeVariants> & {
    title: ReactNode;
    action?: ReactNode;
  };

/** Something the person must know now. `danger` is announced to screen readers. */
function Notice({ className, variant, title, action, children, ...props }: NoticeProps) {
  const kind = variant ?? "info";
  const Icon = icons[kind];

  return (
    <div
      data-slot="notice"
      role={kind === "danger" ? "alert" : undefined}
      className={cn(noticeVariants({ variant: kind }), className)}
      {...props}
    >
      <Icon aria-hidden="true" className="mt-px size-5 shrink-0" />
      <div className="min-w-0">
        <p className="font-extrabold">{title}</p>
        <div>{children}</div>
        {action === undefined ? null : <div className="mt-2.5">{action}</div>}
      </div>
    </div>
  );
}

export { Notice, noticeVariants };
