import * as Schema from "effect/Schema";
import type { Archivo } from "./archivo.ts";
import { Cita, Fecha, Id } from "./comunes.ts";
import { sinErroresDeLenguaje } from "./lenguaje-claro.ts";
import {
  Clasificacion,
  CodigoContenido,
  type Contenido,
  CuerpoContenido,
  type EstadoContenido,
} from "./contenido.ts";
import { type PermisoUso, permisoEnVigor, permiteUso, versionesActuales } from "./permiso.ts";

/**
 * What an author fills in to register content (scope §3.7). Id, status, people and timestamps
 * belong to the system. A seed entry is the same plus `revisado`.
 */
export const DatosContenido = Schema.Struct({
  codigo: CodigoContenido,
  titulo: Schema.NonEmptyString,
  descripcion: Schema.String,
  clasificacion: Clasificacion,
  cuerpo: CuerpoContenido,
  fuenteRef: Cita,
  duracionMin: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  horasEquivalentes: Schema.NullOr(
    Schema.Number.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  ),
  revisarAntesDe: Schema.NullOr(Fecha),
});
export type DatosContenido = typeof DatosContenido.Type;

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

export const RolCatalogo = Schema.Literals(["autor", "revisor", "cuidador", "lider"]);
export type RolCatalogo = typeof RolCatalogo.Type;

/** Who is acting in the console. Only the id and roles travel: never a name or an email. */
export class UsuarioCatalogo extends Schema.Class<UsuarioCatalogo>("UsuarioCatalogo")({
  id: Id,
  roles: Schema.NonEmptyArray(RolCatalogo),
}) {}

/** The request does not say who is acting, or test users are turned off. */
export class UsuarioNoIdentificado extends Schema.TaggedError<UsuarioNoIdentificado>()(
  "UsuarioNoIdentificado",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 401 },
) {}

// ---------------------------------------------------------------------------------------------
// Review actions
// ---------------------------------------------------------------------------------------------

export const ComentarioDevolucion = Schema.Struct({ comentario: Schema.NonEmptyString });
export const MotivoRetiro = Schema.Struct({ motivo: Schema.NonEmptyString });

// ---------------------------------------------------------------------------------------------
// Checklist (scope §3.7)
// ---------------------------------------------------------------------------------------------

export class ItemChequeo extends Schema.Class<ItemChequeo>("ItemChequeo")({
  id: Schema.NonEmptyString,
  descripcion: Schema.NonEmptyString,
  obligatorio: Schema.Boolean,
  cumple: Schema.Boolean,
}) {}

export class ResultadoChequeo extends Schema.Class<ResultadoChequeo>("ResultadoChequeo")({
  items: Schema.Array(ItemChequeo),
}) {
  /** Descriptions of the mandatory items that are not met. */
  get faltantes(): ReadonlyArray<string> {
    return this.items
      .filter((item) => item.obligatorio && !item.cumple)
      .map((item) => item.descripcion);
  }
}

/** Longest recommended video for a phone (scope §3.7, item 8). */
const MAX_VIDEO_RECOMENDADO_MIN = 10;

/**
 * The checklist a piece of content must pass before it is sent to review and before it is
 * published (scope §3.7). Usage permits are only required for teaching material (§3.8): Manual
 * protocols, cases and cards cite their source instead. Title and description must have no error
 * from the plain-language verifier (§6.4); its warnings do not block.
 */
export const verificarListaDeChequeo = (
  contenido: Pick<
    Contenido,
    | "clasificacion"
    | "cuerpo"
    | "titulo"
    | "descripcion"
    | "fuenteRef"
    | "duracionMin"
    | "revisarAntesDe"
  >,
  permisos: ReadonlyArray<PermisoUso>,
  hoy: string,
  archivos: ReadonlyArray<Pick<Archivo, "rol" | "estado">> = [],
  estadosLecciones: ReadonlyArray<EstadoContenido> = [],
): ResultadoChequeo => {
  const cuerpo = contenido.cuerpo;
  const esMaterial =
    cuerpo.tipo !== "protocolo" &&
    cuerpo.tipo !== "caso" &&
    cuerpo.tipo !== "tarjeta" &&
    cuerpo.tipo !== "curso";
  const actuales = versionesActuales(permisos);
  const autorizacionImagen = actuales.some(
    (permiso) => permiso.tipo === "autorizacion_imagen" && permisoEnVigor(permiso, hoy),
  );

  const accesible = (() => {
    if (cuerpo.tipo === "video" || cuerpo.tipo === "audio") {
      return cuerpo.transcripcion !== null;
    }
    if (cuerpo.tipo === "imagen") {
      return cuerpo.textoAlternativo !== null;
    }
    return true;
  })();

  const items = [
    new ItemChequeo({
      id: "clasificacion",
      descripcion: "Tema específico, subtema, ciclo y modalidad de la matriz",
      obligatorio: true,
      cumple: contenido.clasificacion.subtemaId !== null,
    }),
    new ItemChequeo({
      id: "competencias",
      descripcion: "Al menos una competencia con peso",
      obligatorio: true,
      cumple: contenido.clasificacion.competencias.length > 0,
    }),
    new ItemChequeo({
      id: "titulo_descripcion",
      descripcion: "Título y descripción en lenguaje claro",
      obligatorio: true,
      cumple:
        contenido.titulo.trim() !== "" &&
        contenido.descripcion.trim() !== "" &&
        sinErroresDeLenguaje(contenido.titulo) &&
        sinErroresDeLenguaje(contenido.descripcion),
    }),
    new ItemChequeo({
      id: "fuente_permiso",
      descripcion: esMaterial
        ? "Fuente o autor, y permiso de uso registrado y vigente"
        : "Fuente o autor",
      obligatorio: true,
      cumple:
        contenido.fuenteRef.trim() !== "" && (!esMaterial || permiteUso(permisos, "mostrar", hoy)),
    }),
    new ItemChequeo({
      id: "accesibilidad",
      descripcion: "Accesibilidad: transcripción en video y audio, texto alternativo en imágenes",
      obligatorio: true,
      cumple: accesible,
    }),
    new ItemChequeo({
      id: "datos_personales",
      descripcion: "Autorización de imagen registrada si aparecen personas identificables",
      obligatorio: true,
      cumple:
        !esMaterial ||
        !("personasIdentificables" in cuerpo) ||
        !cuerpo.personasIdentificables ||
        autorizacionImagen,
    }),
    new ItemChequeo({
      id: "archivos",
      descripcion: "Archivo del material subido y procesado",
      obligatorio: true,
      cumple:
        !esMaterial ||
        !("formato" in cuerpo) ||
        cuerpo.formato === "url" ||
        (archivos.some((archivo) => archivo.rol === "original" && archivo.estado === "listo") &&
          archivos.every((archivo) => archivo.rol === "evidencia" || archivo.estado === "listo")),
    }),
    new ItemChequeo({
      id: "lecciones",
      descripcion: "Lecciones que apuntan a contenido publicado",
      obligatorio: true,
      cumple:
        cuerpo.tipo !== "curso" ||
        (cuerpo.lecciones.length > 0 &&
          estadosLecciones.length === cuerpo.lecciones.length &&
          estadosLecciones.every((estado) => estado === "publicado")),
    }),
    new ItemChequeo({
      id: "duracion",
      descripcion: "Duración estimada",
      obligatorio: true,
      cumple: contenido.duracionMin > 0,
    }),
    new ItemChequeo({
      id: "peso_celular",
      descripcion: "Video de 10 minutos o menos para el celular",
      obligatorio: false,
      cumple: cuerpo.tipo !== "video" || contenido.duracionMin <= MAX_VIDEO_RECOMENDADO_MIN,
    }),
    new ItemChequeo({
      id: "vigencia",
      descripcion: "Vigencia o fecha de revisión",
      obligatorio: false,
      cumple: contenido.revisarAntesDe !== null,
    }),
  ];
  return new ResultadoChequeo({ items });
};

// ---------------------------------------------------------------------------------------------
// Bulk import (scope §3.6)
// ---------------------------------------------------------------------------------------------

/** Why a seed could not be loaded. Nothing is written when this happens. */
export class SemillaInvalida extends Schema.TaggedError<SemillaInvalida>()(
  "SemillaInvalida",
  { errores: Schema.NonEmptyArray(Schema.NonEmptyString) },
  { httpApiStatus: 422 },
) {}

/** What a load did, entry by entry (`codigo vN`). */
export class ResumenCarga extends Schema.Class<ResumenCarga>("ResumenCarga")({
  insertados: Schema.Array(Schema.String),
  actualizados: Schema.Array(Schema.String),
  publicados: Schema.Array(Schema.String),
  sinCambios: Schema.Array(Schema.String),
}) {}
