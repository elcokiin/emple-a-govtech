import * as Schema from "effect/Schema";

/** Below this many answers a result could point to a person, so it is not accepted. */
export const MINIMO_RESPUESTAS = 5;

const Porcentaje = Schema.Number.pipe(
  Schema.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(100)),
);

/**
 * The monthly, aggregated result of a satisfaction survey an entity already runs. The real
 * attention is measured with it: it is never recorded or transcribed. Individual answers, open
 * comments and complaints stay with the entity; decoding drops any extra field.
 */
export class ResultadoEncuesta extends Schema.Class<ResultadoEncuesta>("ResultadoEncuesta")({
  entidad: Schema.NonEmptyString,
  periodo: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-(?:0[1-9]|1[0-2])$/u))),
  respuestas: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(MINIMO_RESPUESTAS))),
  satisfechosPct: Porcentaje,
  claroQueSiguePct: Schema.NullOr(Porcentaje),
}) {}
