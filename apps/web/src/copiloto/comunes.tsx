import type { FuenteCopiloto, TarjetaFija } from "@govtech/domain/copiloto";
import { buttonVariants, cn } from "@govtech/ui";
import { BookOpen, ExternalLink, FileText } from "lucide-react";
import { useEnlace } from "../catalogo/navegacion.tsx";

/** Pieces shared by the guide and the chat. */

export function Tarjetas({ tarjetas }: { tarjetas: ReadonlyArray<TarjetaFija> }) {
  return (
    <ul className="grid gap-3">
      {tarjetas.map((tarjeta) => (
        <li
          key={tarjeta.id}
          className="grid gap-1 rounded-xl border-2 border-danger-border bg-danger p-3.5 text-danger-foreground"
        >
          <p className="text-base font-extrabold">{tarjeta.titulo}</p>
          <p className="text-base">{tarjeta.texto}</p>
        </li>
      ))}
    </ul>
  );
}

/** "De dónde sale": every source with its page, the protocol in the app and the Manual PDF. */
export function Fuentes({ fuentes }: { fuentes: ReadonlyArray<FuenteCopiloto> }) {
  const enlace = useEnlace();
  return (
    <div className="grid gap-2.5 rounded-xl border-2 border-info-border bg-card p-3 text-foreground">
      <p className="flex items-center gap-2 text-sm font-extrabold text-info-foreground">
        <FileText aria-hidden="true" className="size-4.5 shrink-0" />
        De dónde sale
      </p>
      <ul className="grid gap-3">
        {fuentes.map((fuente) => (
          <li key={fuente.protocoloId} className="grid gap-2">
            <div className="grid">
              <p className="text-base leading-snug font-bold">{fuente.nombre}</p>
              <p className="text-sm text-muted-foreground">{`Manual, p. ${fuente.pagina}`}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={enlace(Object.fromEntries(new URLSearchParams(fuente.enlaceApp)))}
                target="_blank"
                rel="noopener"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                <BookOpen aria-hidden="true" />
                Ver protocolo
              </a>
              <a
                href={fuente.enlaceManual}
                target="_blank"
                rel="noopener"
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
              >
                <ExternalLink aria-hidden="true" />
                Manual (PDF)
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
