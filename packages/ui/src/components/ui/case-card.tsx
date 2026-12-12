import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { CheckIcon, ClockIcon, LockIcon, MessageSquareIcon } from "lucide-react";
import { Badge } from "./badge.tsx";

type CaseCardProps = Omit<ComponentProps<"article">, "title"> & {
  /** The situation, never the group the person belongs to. */
  title: string;
  skill: string;
  duration: string;
  done?: boolean;
  action?: ReactNode;
};

function CaseCard({
  title,
  skill,
  duration,
  done = false,
  action,
  className,
  children,
  ...props
}: CaseCardProps) {
  return (
    <article
      data-slot="case-card"
      className={cn("grid content-start gap-2.5 rounded-2xl bg-card p-4", className)}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl leading-tight font-extrabold text-balance">{title}</h3>
        {done ? (
          <Badge variant="good">
            <CheckIcon aria-hidden="true" /> Hecho
          </Badge>
        ) : null}
      </div>
      <p>{children}</p>
      <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <MessageSquareIcon aria-hidden="true" className="size-4" /> {skill}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClockIcon aria-hidden="true" className="size-4" /> {duration}
        </span>
      </p>
      {action}
    </article>
  );
}

/** A case that is not open yet. Always say how it opens. */
function LockedCase({
  title,
  hint,
  className,
  ...props
}: Omit<ComponentProps<"article">, "title" | "children"> & { title: string; hint: string }) {
  return (
    <article
      data-slot="locked-case"
      className={cn(
        "flex items-start gap-3 rounded-2xl border-2 border-dashed border-border p-4",
        className,
      )}
      {...props}
    >
      <LockIcon aria-label="Por abrir:" className="mt-px size-5 shrink-0" />
      <div>
        <h3 className="leading-tight font-extrabold text-muted-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    </article>
  );
}

export { CaseCard, LockedCase };
