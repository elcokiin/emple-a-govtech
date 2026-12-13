import type { ComponentProps, ReactNode } from "react";
import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  toast,
} from "@ui-sdk/react/toast";
import type { ToastType } from "@ui-sdk/react/toast";
import { cn } from "cn";
import {
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  OctagonXIcon,
  TriangleAlertIcon,
  type LucideIcon,
  XIcon,
} from "lucide-react";

export { toast, type ToastType };

const TONO = {
  default: "border-info-border bg-info text-info-foreground",
  info: "border-info-border bg-info text-info-foreground",
  success: "border-good-border bg-good text-good-foreground",
  warning: "border-improve-border bg-improve text-improve-foreground",
  error: "border-danger-border bg-danger text-danger-foreground",
  loading: "border-info-border bg-info text-info-foreground",
} satisfies { readonly [Tipo in ToastType]: string };

const ICONO = {
  default: InfoIcon,
  info: InfoIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  error: OctagonXIcon,
  loading: LoaderCircleIcon,
} satisfies { readonly [Tipo in ToastType]: LucideIcon };

type ToasterProps = Omit<ComponentProps<typeof ToastRegion>, "toaster" | "children" | "aria-label">;

/**
 * The app's notification region. Mount it once, near the root, and call `toast`,
 * `toast.success` or `toast.error` from anywhere to show a message.
 */
function Toaster({ className, side = "bottom", align = "end", ...props }: ToasterProps) {
  return (
    <ToastRegion
      side={side}
      align={align}
      aria-label="Notificaciones"
      className={cn("w-[min(24rem,calc(100vw-2rem))] p-3 sm:p-4", className)}
      {...props}
    >
      {(datos) => {
        const Icono = ICONO[datos.type];
        return (
          <Toast
            className={cn(
              "pointer-events-auto flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-base leading-snug shadow-lg transition-opacity duration-200 ease-out data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
              "mt-2 first:mt-0",
              TONO[datos.type],
            )}
          >
            <Icono
              aria-hidden="true"
              className={cn(
                "mt-px size-5 shrink-0",
                datos.type === "loading" && "motion-safe:animate-spin",
              )}
            />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <ToastTitle className="font-extrabold" />
              <ToastDescription />
            </div>
            <ToastAction className="shrink-0 self-center rounded-lg text-sm font-bold underline underline-offset-2 hover:no-underline" />
            <ToastClose
              aria-label="Cerrar notificación"
              className="shrink-0 self-center rounded-lg p-1 hover:bg-foreground/10"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </ToastClose>
          </Toast>
        );
      }}
    </ToastRegion>
  );
}

type OpcionesAviso = {
  readonly descripcion?: ReactNode;
  readonly duracion?: number;
};

type AjustesAviso = { description?: ReactNode; duration?: number };

const opciones = ({ descripcion, duracion }: OpcionesAviso) => {
  const ajustes: AjustesAviso = {};
  if (descripcion !== undefined) {
    ajustes.description = descripcion;
  }
  if (duracion !== undefined) {
    ajustes.duration = duracion;
  }
  return ajustes;
};

/** Shows a message that says something went well. */
function avisoExito(titulo: ReactNode, opcionesAviso: OpcionesAviso = {}) {
  return toast.success(titulo, opciones(opcionesAviso));
}

/** Shows a message that says something failed. */
function avisoError(titulo: ReactNode, opcionesAviso: OpcionesAviso = {}) {
  return toast.error(titulo, opciones(opcionesAviso));
}

/** Shows a neutral message. */
function avisoInfo(titulo: ReactNode, opcionesAviso: OpcionesAviso = {}) {
  return toast.info(titulo, opciones(opcionesAviso));
}

export { Toaster, avisoError, avisoExito, avisoInfo };
