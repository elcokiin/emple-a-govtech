import * as Schema from "effect/Schema";

/**
 * The 6 competencies of the Manual V3 (Cap. I §1.3, framed by Decreto 815 de 2018). They are
 * independent from the thematic axes. The scope document listed 8; the team chose the official 6
 * (2026-12-12). The practice feedback (HU-03) uses four of them.
 */
export const CodigoCompetencia = Schema.Literals([
  "orientacion_ciudadania",
  "empatia",
  "resolucion_conflictos",
  "comunicacion_efectiva",
  "colaboracion",
  "efectividad",
]);
export type CodigoCompetencia = typeof CodigoCompetencia.Type;

export class Competencia extends Schema.Class<Competencia>("Competencia")({
  codigo: CodigoCompetencia,
  nombre: Schema.NonEmptyString,
}) {}

/** How much a piece of content develops one competency, in (0, 1]. */
export class CompetenciaPeso extends Schema.Class<CompetenciaPeso>("CompetenciaPeso")({
  competencia: CodigoCompetencia,
  peso: Schema.Number.pipe(
    Schema.check(Schema.isBetween({ minimum: 0, maximum: 1, exclusiveMinimum: true })),
  ),
}) {}
