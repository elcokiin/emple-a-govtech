import type { RolUsuario } from "@govtech/domain/auth";
import { Badge, cn } from "@govtech/ui";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  type LucideIcon,
  UserRound,
  Users,
} from "lucide-react";
import { Titulo } from "../catalogo/comunes.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import { type EtapaRecorrido, RECORRIDO, etapaDe, puedeAbrir } from "./recorrido.ts";

const ICONOS: Record<EtapaRecorrido["id"], LucideIcon> = {
  servidor: UserRound,
  lider: Building2,
  entrenador: GraduationCap,
  admin: Users,
};

function Etapa({ etapa, numero, rol }: { etapa: EtapaRecorrido; numero: number; rol: RolUsuario }) {
  const enlace = useEnlace();
  const tuya = etapaDe(rol) === etapa.id;
  const Icono = ICONOS[etapa.id];
  return (
    <section
      id={etapa.id}
      aria-labelledby={`${etapa.id}-titulo`}
      className={cn(
        "grid gap-4 rounded-2xl p-5 sm:p-6",
        tuya ? "border-2 border-primary bg-card" : "border border-border bg-card",
      )}
    >
      <header className="flex flex-wrap items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-foreground text-background">
          <Icono aria-hidden="true" className="size-6" />
        </span>
        <div className="grid">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
            Etapa {numero}
          </span>
          <h2 id={`${etapa.id}-titulo`} className="text-2xl font-extrabold">
            {etapa.quien}
          </h2>
          <p className="text-sm text-muted-foreground">{etapa.para}</p>
        </div>
        {tuya ? <Badge className="ml-auto">Tu parte</Badge> : null}
      </header>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {etapa.pasos.map((paso, indice) => {
          const abre = puedeAbrir(paso, rol);
          const contenido = (
            <>
              <span className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-control text-sm font-extrabold">
                  {indice + 1}
                </span>
                <strong className="text-lg font-extrabold">{paso.titulo}</strong>
              </span>
              <span className="text-sm text-muted-foreground">{paso.que}</span>
              <span className="mt-auto flex items-center gap-1 text-sm font-extrabold">
                {abre ? (
                  <>
                    Abrir <ArrowRight aria-hidden="true" className="size-4" />
                  </>
                ) : (
                  <span className="text-muted-foreground">Lo usa: {etapa.quien.toLowerCase()}</span>
                )}
              </span>
            </>
          );
          const clase =
            "grid min-h-36 content-start gap-2 rounded-xl border border-border bg-background p-4";
          return (
            <li key={paso.titulo}>
              {abre ? (
                <a
                  href={paso.vista === "" ? enlace() : enlace({ vista: paso.vista })}
                  className={cn(clase, "h-full transition-colors hover:border-control focus-ring")}
                >
                  {contenido}
                </a>
              ) : (
                <div className={cn(clase, "h-full")}>{contenido}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Academia: the whole product walked end to end, with the reader's own part highlighted. */
export function Academia({ rol }: { rol: RolUsuario }) {
  return (
    <div className="grid gap-6">
      <Titulo descripcion="El recorrido completo de Emplea-a, de punta a punta. Tu parte está marcada; abre cualquier paso para verlo.">
        Academia
      </Titulo>
      <nav aria-label="Etapas del recorrido" className="flex flex-wrap gap-2">
        {RECORRIDO.map((etapa, indice) => (
          <a
            key={etapa.id}
            href={`#${etapa.id}`}
            className={cn(
              "inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-sm font-extrabold focus-ring",
              etapaDe(rol) === etapa.id ? "border-primary" : "border-control",
            )}
          >
            {indice + 1}. {etapa.quien}
          </a>
        ))}
      </nav>
      {RECORRIDO.map((etapa, indice) => (
        <Etapa key={etapa.id} etapa={etapa} numero={indice + 1} rol={rol} />
      ))}
      <p className="text-sm text-muted-foreground">
        La IA propone y una persona valida. Las prácticas y Cuéntame son privados; los líderes y el
        entrenador solo ven cifras agregadas.
      </p>
    </div>
  );
}
