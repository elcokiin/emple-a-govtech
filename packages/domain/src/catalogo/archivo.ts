import * as Schema from "effect/Schema";
import { Id } from "./comunes.ts";
import type { TipoRecurso } from "./contenido.ts";

/** Original upload and the files derived from it. */
export const RolArchivo = Schema.Literals([
  "original",
  "pdf",
  "miniatura",
  "vtt",
  "hls",
  "evidencia",
]);

/** Processing status (scope §6.8). Only `listo` files can be served. */
export const EstadoArchivo = Schema.Literals([
  "subido",
  "analizado",
  "convertido",
  "listo",
  "rechazado",
]);
export type EstadoArchivo = typeof EstadoArchivo.Type;

const MB = 1_048_576;

/** Upload size limit per material kind (scope §3.7). Links have no file. */
export const LIMITE_BYTES = {
  video: 500 * MB,
  presentacion: 50 * MB,
  documento: 30 * MB,
  imagen: 10 * MB,
  audio: 50 * MB,
  enlace: null,
} satisfies { readonly [Tipo in TipoRecurso]: number | null };

/** A file in a private Blob Storage container. Readers only ever get a short-lived signed URL. */
export class Archivo extends Schema.Class<Archivo>("Archivo")(
  Schema.Struct({
    id: Id,
    contenidoId: Id,
    rol: RolArchivo,
    blobPath: Schema.NonEmptyString,
    mime: Schema.NonEmptyString,
    tamanoBytes: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
    sha256: Schema.NullOr(Schema.String.pipe(Schema.check(Schema.isPattern(/^[0-9a-f]{64}$/u)))),
    duracionS: Schema.NullOr(Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)))),
    paginas: Schema.NullOr(Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1)))),
    estado: EstadoArchivo,
    motivoRechazo: Schema.NullOr(Schema.NonEmptyString),
  }).pipe(
    Schema.check(
      Schema.makeFilter((archivo) =>
        (archivo.estado === "rechazado") === (archivo.motivoRechazo !== null)
          ? undefined
          : {
              path: ["motivoRechazo"],
              issue: "solo un archivo rechazado tiene motivo, y siempre lo tiene",
            },
      ),
    ),
  ),
) {}
