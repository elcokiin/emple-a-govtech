import { buttonVariants, cn, Kbd, Tooltip, TooltipContent, TooltipTrigger } from "@govtech/ui";
import { Moon, Sun } from "lucide-react";
import { alternarTema, useTema } from "./tema-interfaz.ts";

interface BotonTemaProps {
  readonly className?: string;
}

/** Icon button that toggles the interface theme; the tooltip teaches the `d` shortcut. */
export function BotonTema({ className }: BotonTemaProps) {
  const oscuro = useTema() === "oscuro";
  const etiqueta = oscuro ? "Cambiar a tema claro" : "Cambiar a tema oscuro";

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={etiqueta}
        aria-pressed={oscuro}
        onClick={alternarTema}
        className={cn(buttonVariants({ variant: "ghost", size: "icon-xs" }), className)}
      >
        {oscuro ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent>
        {etiqueta}
        <Kbd>D</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
