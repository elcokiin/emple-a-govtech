import * as Schema from "effect/Schema";

/** Did the attention solve the citizen's need? "Where to go" counts as good guidance. */
export const Resolucion = Schema.Literals(["si", "me_dijeron_a_donde_ir", "no"]);

/**
 * One anonymous answer to the three-question survey the citizen fills in after an attention. It
 * is tied to the servant's pseudonym, never to a name, and keeps nothing about the citizen:
 * decoding drops any extra field such as a name, an ID number or a comment.
 */
export class RespuestaEncuesta extends Schema.Class<RespuestaEncuesta>("RespuestaEncuesta")({
  seudonimo: Schema.NonEmptyString,
  trato: Schema.Literals([1, 2, 3, 4, 5]),
  quedoClaroQueSigue: Schema.Boolean,
  resolvio: Resolucion,
  respondida: Schema.NonEmptyString,
}) {}
