import * as Schema from "effect/Schema";

/** Below this many answers a result could point to a person, so it is not accepted. */
export const MINIMO_RESPUESTAS = 10;

const Porcentaje = Schema.Number.pipe(
  Schema.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(100)),
);

/** Channels the entities already survey: QR at the desk, phone (195 and SMS) and virtual. */
export const CanalEncuesta = Schema.Literals(["presencial", "telefonico", "virtual"]);

/**
 * The aggregated result of a satisfaction survey an entity already runs, for one service point,
 * channel and month. The real attention is measured with it: it is never recorded or
 * transcribed, and surveys do not identify the public servant. Individual answers, open
 * comments and complaints stay with the entity; decoding drops any extra field.
 */
export class ResultadoEncuesta extends Schema.Class<ResultadoEncuesta>("ResultadoEncuesta")({
  entidad: Schema.NonEmptyString,
  punto: Schema.NonEmptyString,
  canal: CanalEncuesta,
  periodo: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-(?:0[1-9]|1[0-2])$/u))),
  respuestas: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(MINIMO_RESPUESTAS))),
  tratoBajoPct: Porcentaje,
  resueltaPct: Schema.NullOr(Porcentaje),
  claroQueSiguePct: Schema.NullOr(Porcentaje),
}) {}
