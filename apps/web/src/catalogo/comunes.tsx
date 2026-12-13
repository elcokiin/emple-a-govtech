import type { Ciclo, Contenido, TipoContenido } from "@govtech/domain/catalogo";
import { Badge, Notice } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Cause from "effect/Cause";
import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { ErrorCatalogo } from "./api.ts";
import { type Miga, Migas } from "./navegacion.tsx";

export const NOMBRE_TIPO = {
  protocolo: "Protocolo",
  caso: "Caso práctico",
  tarjeta: "Tarjeta",
  curso: "Microcurso",
  video: "Video",
  presentacion: "Presentación",
  documento: "Documento",
  imagen: "Imagen",
  audio: "Audio",
  enlace: "Enlace",
} satisfies { readonly [Tipo in TipoContenido]: string };

export const NOMBRE_CICLO = {
  1: "Ciclo 1 · Sensibilización",
  2: "Ciclo 2 · Uso práctico",
  3: "Ciclo 3 · Profundización",
} satisfies { readonly [Numero in Ciclo]: string };

export const NOMBRE_COMPETENCIA = {
  orientacion_ciudadania: "Orientación a la ciudadanía",
  empatia: "Empatía",
  resolucion_conflictos: "Resolución de conflictos",
  comunicacion_efectiva: "Comunicación efectiva",
  colaboracion: "Colaboración",
  efectividad: "Efectividad",
} satisfies {
  readonly [Codigo in Contenido["clasificacion"]["competencias"][number]["competencia"]]: string;
};

function Cargando() {
  return (
    <p className="flex items-center gap-2 text-muted-foreground" role="status">
      <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />
      Cargando el catálogo…
    </p>
  );
}

/** The readable message of a failed catalog call. */
export const mensajeDe = (causa: Cause.Cause<unknown>): string => {
  const error = Cause.squash(causa);
  return error instanceof ErrorCatalogo ? error.mensaje : "No pudimos cargar el catálogo.";
};

/** Renders an async catalog result: loading, a readable error, or the content. */
export function Resultado<A>({
  resultado,
  children,
}: {
  resultado: AsyncResult.AsyncResult<A, unknown>;
  children: (valor: A) => ReactNode;
}) {
  return AsyncResult.match(resultado, {
    onInitial: () => <Cargando />,
    onFailure: ({ cause }) => (
      <Notice variant="danger" title="Algo no salió bien">
        {mensajeDe(cause)}
      </Notice>
    ),
    onSuccess: ({ value }) => children(value),
  });
}

export function EtiquetasContenido({ contenido }: { contenido: Contenido }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Badge variant="secondary">{NOMBRE_TIPO[contenido.tipo]}</Badge>
      <Badge variant="info">{NOMBRE_CICLO[contenido.clasificacion.ciclo]}</Badge>
      <Badge variant="outline">{contenido.codigo}</Badge>
    </div>
  );
}

export function Titulo({
  children,
  migas,
  acciones,
  descripcion,
}: {
  children: ReactNode;
  /** Where this page sits under the catalog home; the last crumb is the current page. */
  migas?: ReadonlyArray<Miga>;
  acciones?: ReactNode;
  descripcion?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-2">
        {migas === undefined ? null : <Migas migas={migas} />}
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{children}</h1>
        {descripcion === undefined ? null : (
          <p className="max-w-3xl text-muted-foreground">{descripcion}</p>
        )}
      </div>
      {acciones === undefined ? null : <div className="flex flex-wrap gap-2">{acciones}</div>}
    </header>
  );
}
