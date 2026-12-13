import type { RolUsuario } from "@govtech/domain/auth";
import { useAtomValue } from "@effect/atom-react";
import { Badge, cn } from "@govtech/ui";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  GraduationCap,
  type LucideIcon,
  UserRound,
  Users,
} from "lucide-react";
import { Titulo } from "../catalogo/comunes.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import { GUIA, indiceGuia, pasoGuiaAtom } from "./guia.ts";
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

/** Guided tour: a real screen with the component to look at spotlighted, and a recorded voice. */
function Guia({ rol }: { rol: RolUsuario }) {
  const enlace = useEnlace();
  const indice = indiceGuia(useAtomValue(pasoGuiaAtom));
  const paso = GUIA[indice] ?? GUIA[0];
  if (paso === undefined) return null;
  const ir = (n: number) => enlace({ vista: "academia", paso: String(n + 1) });
  const boton =
    "inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-5 text-sm font-extrabold focus-ring";
  return (
    <section
      aria-labelledby="guia-titulo"
      className="grid gap-6 rounded-2xl border-2 border-primary bg-card p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center"
    >
      <div className="grid place-items-center">
        <figure
          className={cn(
            "relative overflow-hidden bg-background",
            paso.movil
              ? "w-full max-w-[300px] rounded-[2rem] border-[10px] border-foreground"
              : "w-full rounded-xl border-4 border-foreground",
          )}
        >
          <img
            src={`/academia/${paso.id}.webp`}
            alt={`Pantalla: ${paso.titulo}`}
            className="block w-full"
          />
          <span
            aria-hidden="true"
            className="absolute rounded-xl border-4 border-primary transition-all duration-500"
            style={{
              left: `${paso.foco.x}%`,
              top: `${paso.foco.y}%`,
              width: `${paso.foco.w}%`,
              height: `${paso.foco.h}%`,
              boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.45)",
            }}
          />
        </figure>
      </div>
      <div className="grid content-center gap-4">
        <span className="text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
          Recorrido guiado · Paso {indice + 1} de {GUIA.length} · {paso.quien}
        </span>
        <h2 id="guia-titulo" className="text-3xl font-extrabold">
          {paso.titulo}
        </h2>
        <p className="text-lg">{paso.texto}</p>
        <audio
          key={paso.id}
          src={`/academia/voz/${paso.id}.mp3`}
          controls
          autoPlay
          preload="auto"
          className="w-full"
          aria-label={`Escuchar: ${paso.titulo}`}
        />
        <ol aria-label="Pasos del recorrido" className="flex flex-wrap gap-2">
          {GUIA.map((item, n) => (
            <li key={item.id}>
              <a
                href={ir(n)}
                aria-label={`Paso ${n + 1}: ${item.titulo}`}
                aria-current={n === indice ? "step" : undefined}
                className={cn(
                  "grid size-10 place-items-center rounded-full border-2 text-sm font-extrabold focus-ring",
                  n === indice
                    ? "border-primary bg-primary text-primary-foreground"
                    : n < indice
                      ? "border-foreground bg-foreground text-background"
                      : "border-control",
                )}
              >
                {n + 1}
              </a>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          {indice > 0 ? (
            <a href={ir(indice - 1)} className={cn(boton, "border-control")}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Anterior
            </a>
          ) : null}
          {indice < GUIA.length - 1 ? (
            <a
              href={ir(indice + 1)}
              className={cn(boton, "border-primary bg-primary text-primary-foreground")}
            >
              Siguiente <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          ) : (
            <a href={ir(0)} className={cn(boton, "border-primary")}>
              Volver a empezar
            </a>
          )}
          {paso.rol === rol ? (
            <a
              href={paso.vista === "" ? enlace() : enlace({ vista: paso.vista })}
              className={cn(boton, "border-control")}
            >
              Probarlo ahora
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Academia: the whole product walked end to end, with the reader's own part highlighted. */
export function Academia({ rol }: { rol: RolUsuario }) {
  return (
    <div className="grid gap-6">
      <Titulo descripcion="Escucha el recorrido guiado: cada paso resalta el componente que importa. Abajo está el mapa completo por rol.">
        Academia
      </Titulo>
      <Guia rol={rol} />
      <h2 className="text-2xl font-extrabold">Todas las pantallas por rol</h2>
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
