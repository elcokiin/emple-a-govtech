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

/** Weights and thresholds needed to compute progress towards the PIN (`HU-03.5`). */
export interface PesosPin {
  readonly umbral: number;
  readonly pesoSesion: number;
  readonly pesoMicrocurso: number;
  readonly pesoMaterial: number;
  readonly minSesionesReales: number;
  readonly topeMicrocursos: number | null;
}

/** Counts of completed activities that can contribute to the PIN. */
export interface ConteoPin {
  readonly sesiones: number;
  readonly microcursos: number;
  readonly materiales: number;
}

/** Private snapshot of how close a caregiver is to earning the PIN under the active rule. */
export class AvancePin extends Schema.Class<AvancePin>("AvancePin")({
  puntos: NoNegativo,
  umbral: Schema.Number.pipe(Schema.check(Schema.isGreaterThan(0))),
  porcentaje: Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 100 }))),
  sesionesAsistidas: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  minSesionesReales: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  microcursosCompletados: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  puntosMicrocursos: NoNegativo,
  topeMicrocursos: Schema.NullOr(NoNegativo),
  pesoSesion: NoNegativo,
  pesoMicrocurso: NoNegativo,
  alcanzado: Schema.Boolean,
}) {}

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

/**
 * Computes private progress towards the PIN applying `regla`: sessions, capped micro-courses,
 * optional materials, and the minimum required attended sessions (`HU-03.5`, scope §6.6).
 */
export const calcularAvancePin = (conteo: ConteoPin, regla: PesosPin): AvancePin => {
  const sesiones = Math.max(0, Math.trunc(conteo.sesiones));
  const microcursos = Math.max(0, Math.trunc(conteo.microcursos));
  const materiales = Math.max(0, Math.trunc(conteo.materiales));
  const puntosSesiones = sesiones * regla.pesoSesion;
  const brutosMicrocursos = microcursos * regla.pesoMicrocurso;
  const puntosMicrocursos = redondear(
    regla.topeMicrocursos === null
      ? brutosMicrocursos
      : Math.min(brutosMicrocursos, regla.topeMicrocursos),
  );
  const puntosMateriales = materiales * regla.pesoMaterial;
  const puntos = redondear(puntosSesiones + puntosMicrocursos + puntosMateriales);
  const porcentaje = Math.min(100, Math.max(0, Math.round((puntos / regla.umbral) * 100)));
  const alcanzado = puntos >= regla.umbral && sesiones >= regla.minSesionesReales;
  return new AvancePin({
    puntos,
    umbral: regla.umbral,
    porcentaje,
    sesionesAsistidas: sesiones,
    minSesionesReales: regla.minSesionesReales,
    microcursosCompletados: microcursos,
    puntosMicrocursos,
    topeMicrocursos: regla.topeMicrocursos,
    pesoSesion: regla.pesoSesion,
    pesoMicrocurso: regla.pesoMicrocurso,
    alcanzado,
  });
};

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
