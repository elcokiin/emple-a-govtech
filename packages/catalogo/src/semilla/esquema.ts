import { DatosContenido, ResumenCarga, SemillaInvalida } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";

/**
 * One entry of a seed file (scope §3.6): the content an author would register, plus its version and
 * `revisado`. `revisado: true` means a person checked the text and its classification against the
 * Manual; only those entries are published.
 */
export const SemillaContenido = Schema.Struct({
  ...DatosContenido.fields,
  version: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  revisado: Schema.Boolean,
});
export type SemillaContenido = typeof SemillaContenido.Type;

/** A seed file: a list of entries. */
export const ArchivoSemilla = Schema.Array(Schema.Unknown);

export { ResumenCarga, SemillaInvalida };
