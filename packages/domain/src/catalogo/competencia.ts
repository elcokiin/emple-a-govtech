import * as Schema from "effect/Schema";

/**
 * The 8 competencies of the Manual V3 (Cap. I §1.3), as listed in the catalog scope document.
 * They are independent from the thematic axes. Pending: confirm against the official PDF and align
 * with the competencies used by the practice feedback (HU-03).
 */
export const CodigoCompetencia = Schema.Literals([
  "orientacion_ciudadania",
  "empatia",
  "resolucion_conflictos",
  "comunicacion_efectiva",
  "adaptacion_cambio",
  "trabajo_equipo",
  "compromiso",
  "aprendizaje_continuo",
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
