import type { ComponentProps } from "react";
import { cn } from "cn";
import { FileTextIcon } from "lucide-react";

/** Where an answer comes from: document, version and page. If there is no source, say so. */
function SourceNote({ className, children, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="source-note"
      className={cn("flex items-start gap-2 text-sm text-info-foreground", className)}
      {...props}
    >
      <FileTextIcon aria-hidden="true" className="size-4.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export { SourceNote };
