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

/** MIME type of each uploadable format (links have no file). */
export const MIME_POR_FORMATO = {
  mp4: "video/mp4",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
} as const;
export type FormatoConArchivo = keyof typeof MIME_POR_FORMATO;

export const MimeMaterial = Schema.Literals(Object.values(MIME_POR_FORMATO));
export type MimeMaterial = typeof MimeMaterial.Type;

/** What the author declares before uploading a file of a material (scope §5.1). */
export const SolicitudCarga = Schema.Struct({
  nombre: Schema.NonEmptyString.pipe(Schema.check(Schema.isMaxLength(160))),
  mime: MimeMaterial,
  tamanoBytes: Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0))),
});
export type SolicitudCarga = typeof SolicitudCarga.Type;

/**
 * Where the browser uploads the file: a write-only URL that expires in about 15 minutes. After the
 * upload, the author confirms it and the file is processed.
 */
export class CargaAutorizada extends Schema.Class<CargaAutorizada>("CargaAutorizada")({
  archivo: Archivo,
  urlCarga: Schema.NonEmptyString,
  expiraEn: Schema.String,
}) {}

/** What the PWA needs to show published material: a read-only URL that expires soon. */
export class MaterialParaVer extends Schema.Class<MaterialParaVer>("MaterialParaVer")({
  archivoId: Schema.String,
  mime: Schema.NonEmptyString,
  paginas: Schema.NullOr(Schema.Int),
  url: Schema.NonEmptyString,
  expiraEn: Schema.String,
}) {}
