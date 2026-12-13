import {
  Cita,
  Clasificacion,
  CodigoContenido,
  CuerpoContenido,
  Fecha,
} from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";

/**
 * One entry of a seed file (scope §3.6). It carries the content without the fields the loader
 * owns: id, status, author, reviewer and timestamps. `revisado: true` means a person checked the
 * text and its classification against the Manual; only those entries are published.
 */
export const SemillaContenido = Schema.Struct({
  codigo: CodigoContenido,
  version: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  revisado: Schema.Boolean,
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
export type SemillaContenido = typeof SemillaContenido.Type;

/** A seed file: a list of entries. */
export const ArchivoSemilla = Schema.Array(Schema.Unknown);

/** Why a seed could not be loaded. Nothing is written when this happens. */
export class SemillaInvalida extends Schema.TaggedError<SemillaInvalida>()(
  "SemillaInvalida",
  { errores: Schema.NonEmptyArray(Schema.NonEmptyString) },
  { httpApiStatus: 422 },
) {}

/** What a load did, entry by entry. */
export class ResumenCarga extends Schema.Class<ResumenCarga>("ResumenCarga")({
  insertados: Schema.Array(Schema.String),
  actualizados: Schema.Array(Schema.String),
  publicados: Schema.Array(Schema.String),
  sinCambios: Schema.Array(Schema.String),
}) {}
