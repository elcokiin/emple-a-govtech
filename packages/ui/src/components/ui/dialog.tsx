import type { ComponentProps, ReactNode } from "react";
import * as DialogPrimitive from "@ui-sdk/react/dialog";
import { X } from "lucide-react";
import { cn } from "cn";
import { Button } from "./button.tsx";

function Dialog(props: ComponentProps<typeof DialogPrimitive.Dialog>) {
  return <DialogPrimitive.Dialog {...props} />;
}

function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.DialogTrigger>) {
  return <DialogPrimitive.DialogTrigger {...props} />;
}

function DialogClose(props: ComponentProps<typeof DialogPrimitive.DialogClose>) {
  return <DialogPrimitive.DialogClose {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.DialogBackdrop>) {
  return (
    <DialogPrimitive.DialogBackdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-foreground/35 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  position = "center",
  showCloseButton = true,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.DialogContent>, "children"> & {
  children?: ReactNode;
  position?: "center" | "top";
  showCloseButton?: boolean;
}) {
  return (
    <>
      <DialogOverlay />
      <DialogPrimitive.DialogContent
        data-slot="dialog-content"
        data-position={position}
        className={cn(
          "fixed left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl border border-border bg-popover bg-clip-padding text-sm text-popover-foreground shadow-2xl transition duration-150 ease-out outline-hidden data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0",
          position === "top"
            ? "top-[10vh] sm:top-[14vh] data-ending-style:-translate-y-2 data-starting-style:-translate-y-2"
            : "top-1/2 -translate-y-1/2",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <DialogPrimitive.DialogClose
            render={<Button variant="ghost" className="absolute top-3 right-3" size="icon-sm" />}
          >
            <X aria-hidden="true" />
            <span className="sr-only">Cerrar</span>
          </DialogPrimitive.DialogClose>
        ) : null}
      </DialogPrimitive.DialogContent>
    </>
  );
}

function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.DialogTitle>) {
  return (
    <DialogPrimitive.DialogTitle
      data-slot="dialog-title"
      className={cn("text-base font-extrabold text-foreground", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.DialogDescription>) {
  return (
    <DialogPrimitive.DialogDescription
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
};
