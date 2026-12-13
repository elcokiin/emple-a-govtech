import * as Schema from "effect/Schema";
import { Id, Instante } from "./comunes.ts";

/** Actions of the approval flow (scope §3.7). */
export const AccionRevision = Schema.Literals([
  "enviar_revision",
  "devolver",
  "publicar",
  "retirar",
  "nueva_version",
]);
export type AccionRevision = typeof AccionRevision.Type;

/** One entry of a content's review history. Insert-only. */
export class RevisionContenido extends Schema.Class<RevisionContenido>("RevisionContenido")({
  id: Id,
  contenidoId: Id,
  version: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  accion: AccionRevision,
  usuarioId: Id,
  comentario: Schema.NullOr(Schema.NonEmptyString),
  fecha: Instante,
}) {}
