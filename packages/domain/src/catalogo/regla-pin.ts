import * as Schema from "effect/Schema";
import { Fecha, Id, diasEntre } from "./comunes.ts";

const NoNegativo = Schema.Number.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));

/**
 * Weights that turn activities into progress towards the PIN (scope §6.6, decision D1). A rule is
 * never edited: a change creates a new rule with its own validity, and each activity keeps the
 * rule that was in force when it happened, so PINs already granted are not recomputed.
 */
export class ReglaPin extends Schema.Class<ReglaPin>("ReglaPin")(
  Schema.Struct({
    id: Id,
    umbral: Schema.Number.pipe(Schema.check(Schema.isGreaterThan(0))),
    pesoSesion: NoNegativo,
    pesoMicrocurso: NoNegativo,
    pesoMaterial: NoNegativo,
    minSesionesReales: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
    topeMicrocursos: Schema.NullOr(NoNegativo),
    vigenteDesde: Fecha,
    vigenteHasta: Schema.NullOr(Fecha),
  }).pipe(
    Schema.check(
      Schema.makeFilter((regla) =>
        regla.vigenteHasta !== null && diasEntre(regla.vigenteDesde, regla.vigenteHasta) < 0
          ? { path: ["vigenteHasta"], issue: "la vigencia termina antes de empezar" }
          : undefined,
      ),
    ),
  ),
) {}

/** Starting values agreed by the team (decision D4). */
export const PESOS_PIN_SUGERIDOS = {
  umbral: 3,
  pesoSesion: 1,
  pesoMicrocurso: 0.5,
  pesoMaterial: 0,
  minSesionesReales: 1,
  topeMicrocursos: 1.5,
} as const;

/** The rule in force on `fecha`, or `undefined` if none covers it. */
export const reglaVigente = (
  reglas: ReadonlyArray<ReglaPin>,
  fecha: string,
): ReglaPin | undefined =>
  reglas.find(
    (regla) =>
      diasEntre(regla.vigenteDesde, fecha) >= 0 &&
      (regla.vigenteHasta === null || diasEntre(fecha, regla.vigenteHasta) >= 0),
  );
