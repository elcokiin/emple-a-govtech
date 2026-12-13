import { useAtomValue } from "@effect/atom-react";
import {
  type EjeConTemas,
  type Insignia,
  NOMBRE_NIVEL,
  type NivelRuta,
  type Parada,
  type Racha,
  type RutaAprendizaje,
} from "@govtech/domain/catalogo";
import { Notice, cn } from "@govtech/ui";
import { Check, Flame, Lock, ShieldCheck, Trophy } from "lucide-react";
import { ejesAtom } from "../catalogo/atoms.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoMapa } from "../catalogo/esqueletos.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import { rutaAtom } from "./atoms.ts";
import { PestanasRuta } from "./pestanas.tsx";
import { TarjetaPin } from "./tarjeta-pin.tsx";

const nombreTema = (ejes: ReadonlyArray<EjeConTemas>, codigo: string) =>
  ejes.flatMap((eje) => eje.temas).find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

type Enlace = ReturnType<typeof useEnlace>;

const enlaceParada = (enlace: Enlace, parada: Parada) =>
  enlace({ vista: "ruta-parada", tema: parada.tema, ciclo: String(parada.ciclo) });

const ESTADO_PARADA = {
  completada: "completada",
  en_curso: "en curso",
  pendiente: "por empezar",
  sin_contenido: "todavía sin contenido",
} as const satisfies { readonly [Estado in Parada["estado"]]: string };

const DIA_CORTO = new Intl.DateTimeFormat("es-CO", { weekday: "narrow", timeZone: "UTC" });

function TiraDeDias({ racha }: { racha: Racha }) {
  return (
    <ol className="grid grid-cols-14 gap-1" aria-label="Tus últimos 14 días">
      {racha.recientes.map((dia) => {
        const etiqueta = {
          activo: "con práctica",
          descanso: "descanso",
          comodin: "cubierto con comodín",
          sin_actividad: "sin práctica",
          hoy: "hoy, todavía puedes practicar",
        }[dia.estado];
        return (
          <li
            key={dia.fecha}
            className="grid justify-items-center gap-1"
            aria-label={`${dia.fecha}: ${etiqueta}`}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-5 place-items-center rounded-full text-[0.6rem] font-bold",
                dia.estado === "activo" && "bg-foreground text-brand",
                dia.estado === "comodin" && "bg-brand text-brand-foreground",
                dia.estado === "descanso" && "bg-sunken text-muted-foreground",
                dia.estado === "sin_actividad" && "border-2 border-border",
                dia.estado === "hoy" && "border-2 border-dashed border-foreground",
              )}
            >
              {dia.estado === "activo" ? <Check className="size-3" strokeWidth={4} /> : null}
              {dia.estado === "comodin" ? <ShieldCheck className="size-3" /> : null}
            </span>
            <span aria-hidden className="text-[0.6rem] text-muted-foreground uppercase">
              {DIA_CORTO.format(new Date(`${dia.fecha}T12:00:00Z`))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function TarjetaRacha({ racha }: { racha: Racha }) {
  return (
    <section
      aria-labelledby="racha"
      className="grid gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-14 place-items-center rounded-2xl bg-brand text-brand-foreground">
          <Flame aria-hidden className="size-8" />
        </span>
        <div className="grid">
          <h2 id="racha" className="text-2xl font-extrabold">
            {racha.dias === 1 ? "1 día de racha" : `${racha.dias} días de racha`}
          </h2>
          <span className="text-sm text-muted-foreground">
            {racha.activaHoy ? "Ya practicaste hoy." : "Practica hoy para sumar un día."} Mejor
            racha: {racha.mejor}.
          </span>
        </div>
      </div>
      <TiraDeDias racha={racha} />
      <p className="text-sm text-muted-foreground">
        Los fines de semana y festivos no cortan tu racha. Si un día no puedes, usamos un comodín:
        te quedan {racha.comodinesRestantes} este mes.
      </p>
    </section>
  );
}

function SiguientePaso({
  ruta,
  ejes,
}: {
  ruta: RutaAprendizaje;
  ejes: ReadonlyArray<EjeConTemas>;
}) {
  const siguiente = ruta.siguiente;
  const enlace = useEnlace();
  if (siguiente === null) {
    return (
      <Notice variant="good" title="Completaste toda la ruta disponible">
        Cuando haya contenido nuevo, aparecerá aquí tu siguiente parada.
      </Notice>
    );
  }
  return (
    <a
      href={enlaceParada(enlace, siguiente)}
      className="grid gap-1 rounded-2xl border-2 border-primary bg-card p-4 text-card-foreground focus-ring"
    >
      <span className="text-sm font-bold text-muted-foreground">Tu siguiente paso</span>
      <strong className="text-lg font-extrabold">{nombreTema(ejes, siguiente.tema)}</strong>
      <span className="text-sm">
        {NOMBRE_NIVEL[siguiente.ciclo]} · llevas {siguiente.actividades} de {siguiente.meta}{" "}
        actividades
      </span>
      <span className="mt-2 inline-flex min-h-11 w-fit items-center rounded-xl bg-primary px-4 font-extrabold text-primary-foreground">
        {siguiente.actividades === 0 ? "Empezar" : "Seguir"}
      </span>
    </a>
  );
}

/** Zigzag positions (percent of the width) for the stops of a level, like a path on a map. */
const X = [50, 78, 50, 22] as const;
const ALTO_FILA = 112;

function Nodo({ parada, nombre }: { parada: Parada; nombre: string }) {
  const completada = parada.estado === "completada";
  const enlace = useEnlace();
  return (
    <a
      href={enlaceParada(enlace, parada)}
      aria-label={`${nombre}, ${NOMBRE_NIVEL[parada.ciclo]}: ${ESTADO_PARADA[parada.estado]}, ${parada.actividades} de ${parada.meta}${parada.sugerida ? ". Es tu siguiente paso" : ""}`}
      className="group grid justify-items-center gap-1 focus-ring rounded-2xl"
    >
      <span
        className={cn(
          "relative grid size-16 place-items-center rounded-full border-4 text-lg font-extrabold shadow-sm transition-transform group-hover:scale-105",
          completada && "border-foreground bg-foreground text-brand",
          parada.estado === "en_curso" && "border-foreground bg-brand text-brand-foreground",
          parada.estado === "pendiente" && "border-control bg-card text-foreground",
          parada.estado === "sin_contenido" &&
            "border-dashed border-border bg-sunken text-muted-foreground",
          parada.sugerida &&
            "ring-4 ring-primary ring-offset-2 ring-offset-background motion-safe:animate-pulse",
        )}
      >
        {completada ? <Check aria-hidden className="size-8" strokeWidth={3.5} /> : null}
        {parada.estado === "en_curso" || parada.estado === "pendiente" ? (
          <span aria-hidden>
            {parada.actividades}/{parada.meta}
          </span>
        ) : null}
        {parada.estado === "sin_contenido" ? <Lock aria-hidden className="size-6" /> : null}
        {parada.sugerida ? (
          <span className="absolute -top-3 rounded-full bg-primary px-2 py-0.5 text-[0.65rem] font-extrabold whitespace-nowrap text-primary-foreground">
            Sigue aquí
          </span>
        ) : null}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative max-w-[8.5rem] rounded-md bg-background px-1.5 py-0.5 text-center text-xs leading-tight font-semibold",
          parada.estado === "sin_contenido" && "text-muted-foreground",
        )}
      >
        {nombre}
      </span>
    </a>
  );
}

function Hito({ nivel, insignia }: { nivel: NivelRuta; insignia: Insignia | undefined }) {
  const lograda = insignia?.obtenidaEn !== null && insignia !== undefined;
  const enlace = useEnlace();
  return (
    <a
      href={enlace({ vista: "insignias" })}
      aria-label={`Hito: ciclo ${nivel.ciclo} completo. ${lograda ? "Insignia obtenida" : `${nivel.completadas} de ${nivel.disponibles} paradas`}`}
      className="grid justify-items-center gap-1 rounded-2xl focus-ring"
    >
      <span
        className={cn(
          "grid size-20 place-items-center rounded-3xl border-4 rotate-45",
          lograda ? "border-foreground bg-brand" : "border-dashed border-control bg-card",
        )}
      >
        <Trophy
          aria-hidden
          className={cn("size-9 -rotate-45", !lograda && "text-muted-foreground")}
        />
      </span>
      <span
        aria-hidden
        className="relative mt-2 rounded-md bg-background px-1.5 py-0.5 text-center text-xs font-extrabold"
      >
        {lograda
          ? `¡Ciclo ${nivel.ciclo} completo!`
          : `Hito: ${nivel.completadas} de ${nivel.disponibles}`}
      </span>
    </a>
  );
}

function MapaDelNivel({
  nivel,
  ejes,
  insignia,
}: {
  nivel: NivelRuta;
  ejes: ReadonlyArray<EjeConTemas>;
  insignia: Insignia | undefined;
}) {
  const puntos = [...nivel.paradas, null].map((parada, indice) => ({
    parada,
    x: parada === null ? 50 : (X[indice % X.length] ?? 50),
    y: ALTO_FILA / 2 + indice * ALTO_FILA,
  }));
  const alto = puntos.length * ALTO_FILA;
  return (
    <section aria-labelledby={`nivel-${nivel.ciclo}`} className="grid gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={`nivel-${nivel.ciclo}`} className="text-xl font-extrabold first-letter:uppercase">
          {NOMBRE_NIVEL[nivel.ciclo]}
        </h2>
        <span className="text-sm text-muted-foreground">
          {nivel.completadas} de {nivel.disponibles} paradas
        </span>
      </div>
      <div className="relative" style={{ height: alto }}>
        <svg
          aria-hidden
          className="absolute inset-0 size-full"
          viewBox={`0 0 100 ${alto}`}
          preserveAspectRatio="none"
        >
          {puntos.slice(1).map((punto, indice) => {
            const previo = puntos[indice];
            if (previo === undefined) {
              return null;
            }
            const medio = (previo.y + punto.y) / 2;
            const recorrido = previo.parada?.estado === "completada";
            return (
              <path
                key={punto.y}
                d={`M ${previo.x} ${previo.y} C ${previo.x} ${medio}, ${punto.x} ${medio}, ${punto.x} ${punto.y}`}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeWidth={recorrido ? 8 : 5}
                strokeLinecap="round"
                strokeDasharray={recorrido ? undefined : "2 12"}
                className={recorrido ? "stroke-foreground" : "stroke-control"}
              />
            );
          })}
        </svg>
        <ol className="absolute inset-0">
          {puntos.map((punto) => (
            <li
              key={punto.y}
              className="absolute -translate-x-1/2 -translate-y-8"
              style={{ left: `${punto.x}%`, top: punto.y }}
            >
              {punto.parada === null ? (
                <Hito nivel={nivel} insignia={insignia} />
              ) : (
                <Nodo parada={punto.parada} nombre={nombreTema(ejes, punto.parada.tema)} />
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Celebracion({ insignias }: { insignias: ReadonlyArray<Insignia> }) {
  const nuevas = insignias.filter((insignia) => insignia.nueva);
  const enlace = useEnlace();
  if (nuevas.length === 0) {
    return null;
  }
  return (
    <Notice
      variant="good"
      title={
        nuevas.length === 1 ? "¡Ganaste una insignia!" : `¡Ganaste ${nuevas.length} insignias!`
      }
    >
      {nuevas.map((insignia) => insignia.nombre).join(", ")}.{" "}
      <a className="font-bold underline underline-offset-4" href={enlace({ vista: "insignias" })}>
        Ver mis insignias
      </a>
    </Notice>
  );
}

/** The learning route as a map: streak, next step and the three levels with their milestones. */
export function Mapa() {
  const ruta = useAtomValue(rutaAtom);
  const ejes = useAtomValue(ejesAtom);
  return (
    <div className="mx-auto grid w-full max-w-md gap-6">
      <Titulo raiz="Inicio" migas={[{ texto: "Mi ruta" }]}>
        Mi ruta de aprendizaje
      </Titulo>
      <PestanasRuta actual="ruta" />
      <Resultado resultado={ruta} cargando={<EsqueletoMapa />}>
        {(valor) => (
          <Resultado resultado={ejes} cargando={<EsqueletoMapa />}>
            {(listaEjes) => (
              <div className="grid gap-6">
                <Celebracion insignias={valor.insignias} />
                <TarjetaPin pin={valor.pin} />
                <TarjetaRacha racha={valor.racha} />
                <SiguientePaso ruta={valor} ejes={listaEjes} />
                {valor.niveles.map((nivel) => (
                  <MapaDelNivel
                    key={nivel.ciclo}
                    nivel={nivel}
                    ejes={listaEjes}
                    insignia={valor.insignias.find(
                      (item) => item.codigo === `ciclo-${nivel.ciclo}`,
                    )}
                  />
                ))}
                <p className="text-sm text-muted-foreground">
                  La ruta se arma con la Matriz de eje temático 2026 y lo que has hecho. Es
                  voluntaria y no cuenta para tu evaluación. Solo tú ves tu avance.
                </p>
              </div>
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
