import type { ComponentProps } from "react";
import { cn } from "cn";
import { TriangleAlertIcon } from "lucide-react";

/** Label, control and message. Link the message with `aria-describedby` on the control. */
function Field({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="field" className={cn("grid content-start gap-1.5", className)} {...props} />
  );
}

function FieldNote({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="field-note"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Say what happened and how to fix it. */
function FieldError({ className, children, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="field-error"
      className={cn(
        "flex items-start gap-1.5 text-sm font-semibold text-danger-foreground",
        className,
      )}
      {...props}
    >
      <TriangleAlertIcon aria-hidden="true" className="mt-px size-4.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export { Field, FieldError, FieldNote };
