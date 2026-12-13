import * as Schema from "effect/Schema";
import {
  detectarManipulacion,
  normalizarTexto,
  renderizarTranscripcion,
  textoServidor,
} from "./reglas.ts";
import type { MensajePractica } from "./tipos.ts";

/** Rubric criteria, in the order the screen shows them. */
export const CriterioId = Schema.Literals([
  "empatia",
  "claridad",
  "informacion_correcta",
  "cierre",
]);
export type CriterioId = typeof CriterioId.Type;

export const CRITERIOS_ORDEN: ReadonlyArray<CriterioId> = [
  "empatia",
  "claridad",
  "informacion_correcta",
  "cierre",
];

export const ETIQUETA_CRITERIO = {
  empatia: "Empatía",
  claridad: "Claridad",
  informacion_correcta: "Información correcta",
  cierre: "Cierre",
} satisfies { readonly [Criterio in CriterioId]: string };

/**
 * Flags of an attempt. `intento_manipulacion` and `baja_confianza` are also computed by the domain,
 * independently of the model; the evaluator proposes the rest, and `evaluacion_invalida` is set by
 * the system when there was no valid proposal.
 */
export const BanderaIa = Schema.Literals([
  "intento_manipulacion",
  "baja_confianza",
  "posible_info_incorrecta",
  "transcripcion_incompleta",
  "evaluacion_invalida",
]);
export type BanderaIa = typeof BanderaIa.Type;

/** Flags the model may propose: every one except `evaluacion_invalida`. */
export const BANDERAS_MODELO: ReadonlyArray<BanderaIa> = [
  "intento_manipulacion",
  "baja_confianza",
  "posible_info_incorrecta",
  "transcripcion_incompleta",
];

/** Below this confidence the proposal is flagged for review. */
export const UMBRAL_BAJA_CONFIANZA = 0.6;

const Puntaje = Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 100 })));

/** Score of one criterion with the exact phrase that supports it and a concrete suggestion. */
export const PuntajeCriterio = Schema.Struct({
  id: CriterioId,
  puntaje: Puntaje,
  evidencia: Schema.NonEmptyString,
  sugerencia: Schema.NonEmptyString,
});
export type PuntajeCriterio = typeof PuntajeCriterio.Type;

export const TipoMomento = Schema.Literals(["bien", "mejorar"]);
export type TipoMomento = typeof TipoMomento.Type;

/** A moment of the conversation worth pointing out, with its literal phrase. */
export const MomentoClave = Schema.Struct({
  marcaTiempo: Schema.String,
  tipo: TipoMomento,
  frase: Schema.NonEmptyString,
  nota: Schema.NonEmptyString,
});
export type MomentoClave = typeof MomentoClave.Type;

/**
 * What the evaluator proposes, validated before saving: the four criteria exactly once, every piece
 * of evidence literal from the servant and every moment literal from the transcript. `total` is
 * recalculated with the weights of the rubric in force; the model's own total is never trusted.
 */
export const EvaluacionIa = Schema.Struct({
  criterios: Schema.Array(PuntajeCriterio),
  total: Puntaje,
  confianza: Schema.Number.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 1 }))),
  banderas: Schema.Array(BanderaIa),
  momentos: Schema.Array(MomentoClave),
  versionRubrica: Schema.NonEmptyString,
  modelo: Schema.NonEmptyString,
}).pipe(
  Schema.check(
    Schema.makeFilter((evaluacion) => {
      const ids = evaluacion.criterios.map((criterio) => criterio.id);
      const completos =
        ids.length === CRITERIOS_ORDEN.length && CRITERIOS_ORDEN.every((id) => ids.includes(id));
      return completos
        ? undefined
        : { path: ["criterios"], issue: "la evaluación trae los cuatro criterios una sola vez" };
    }),
  ),
);
export type EvaluacionIa = typeof EvaluacionIa.Type;

export const NivelId = Schema.Literals(["inicial", "en_desarrollo", "competente", "destacado"]);
export type NivelId = typeof NivelId.Type;

export interface NivelRubrica {
  readonly id: NivelId;
  readonly nombre: string;
  readonly min: number;
  readonly max: number;
}

export interface DescriptoresCriterio {
  readonly inicial: string;
  readonly en_desarrollo: string;
  readonly competente: string;
  readonly destacado: string;
}

export interface CriterioRubrica {
  readonly id: CriterioId;
  readonly nombre: string;
  readonly peso: number;
  readonly pregunta: string;
  readonly descriptores: DescriptoresCriterio;
}

/** The citizen-service rubric: four criteria from 0 to 100, all with the same weight. */
export interface Rubrica {
  readonly version: string;
  readonly nombre: string;
  readonly escala: { readonly min: number; readonly max: number };
  readonly niveles: ReadonlyArray<NivelRubrica>;
  readonly criterios: ReadonlyArray<CriterioRubrica>;
}

/** Version in force, equal to `content/rubrica.json` of the proposal. */
export const RUBRICA_VIGENTE: Rubrica = {
  version: "2026-12-v1",
  nombre: "Rúbrica de atención a la ciudadanía",
  escala: { min: 0, max: 100 },
  niveles: [
    { id: "inicial", nombre: "Inicial", min: 0, max: 39 },
    { id: "en_desarrollo", nombre: "En desarrollo", min: 40, max: 69 },
    { id: "competente", nombre: "Competente", min: 70, max: 84 },
    { id: "destacado", nombre: "Destacado", min: 85, max: 100 },
  ],
  criterios: [
    {
      id: "empatia",
      nombre: "Empatía",
      peso: 0.25,
      pregunta: "¿Reconoce la situación y la emoción de la persona y la trata con respeto?",
      descriptores: {
        inicial: "Ignora la molestia o responde con frialdad, culpa o impaciencia.",
        en_desarrollo: "Saluda con cortesía, pero no reconoce la situación concreta de la persona.",
        competente:
          "Reconoce la emoción o la situación con sus palabras y mantiene un trato respetuoso.",
        destacado:
          "Nombra la emoción, valida la experiencia y la conecta con una acción concreta para resolver.",
      },
    },
    {
      id: "claridad",
      nombre: "Claridad",
      peso: 0.25,
      pregunta: "¿Explica en lenguaje sencillo, ordenado y sin tecnicismos?",
      descriptores: {
        inicial: "Usa jerga o siglas sin explicar; la persona no sabría qué hacer.",
        en_desarrollo: "Da la información, pero desordenada o con términos técnicos.",
        competente: "Explica en pasos ordenados y en lenguaje cotidiano.",
        destacado:
          "Explica en pasos cortos, confirma que se entendió y adapta el lenguaje a la persona.",
      },
    },
    {
      id: "informacion_correcta",
      nombre: "Información correcta",
      peso: 0.25,
      pregunta: "¿Lo que dice coincide con los datos correctos del caso y evita inventar?",
      descriptores: {
        inicial: "Da información equivocada o inventa requisitos, plazos o costos.",
        en_desarrollo: "Acierta en parte; omite datos clave o da alguno dudoso.",
        competente: "Da los datos clave del caso sin errores.",
        destacado:
          "Da los datos clave, indica el canal oficial y reconoce lo que debe verificar en lugar de suponer.",
      },
    },
    {
      id: "cierre",
      nombre: "Cierre",
      peso: 0.25,
      pregunta: "¿Cierra con un resumen, el siguiente paso y la verificación de dudas?",
      descriptores: {
        inicial: "Termina de forma abrupta o sin decir qué sigue.",
        en_desarrollo: "Despide con cortesía, pero sin siguiente paso claro.",
        competente: "Resume y deja claro el siguiente paso.",
        destacado:
          "Resume, da el siguiente paso, pregunta si quedan dudas y deja un canal de seguimiento.",
      },
    },
  ],
};

const unicos = <T>(valores: ReadonlyArray<T>): ReadonlyArray<T> => [...new Set(valores)];

/** Total = weighted average by the rubric weights, rounded and clamped to 0..100. */
export const totalPonderado = (
  criterios: ReadonlyArray<PuntajeCriterio>,
  rubrica: Rubrica = RUBRICA_VIGENTE,
): number => {
  const pesos = new Map(rubrica.criterios.map((criterio) => [criterio.id, criterio.peso]));
  const total = criterios.reduce(
    (suma, criterio) => suma + criterio.puntaje * (pesos.get(criterio.id) ?? 0),
    0,
  );
  return Math.max(0, Math.min(100, Math.round(total)));
};

/**
 * Criteria whose `evidencia` is not literal in what the servant said. The evaluator must quote exact
 * phrases: when this is not empty, its proposal is not saved.
 */
export const encontrarEvidenciaFaltante = (
  evaluacion: Pick<EvaluacionIa, "criterios">,
  textoDelServidor: string,
): ReadonlyArray<CriterioId> => {
  const haystack = normalizarTexto(textoDelServidor);
  return evaluacion.criterios
    .filter((criterio) => !haystack.includes(normalizarTexto(criterio.evidencia)))
    .map((criterio) => criterio.id);
};

/** Flags that do not depend on the model: detected manipulation and low confidence. */
export const banderasDeterministas = (
  transcripcion: ReadonlyArray<Pick<MensajePractica, "rol" | "texto">>,
  confianza: number | null,
): ReadonlyArray<BanderaIa> => {
  const banderas: Array<BanderaIa> = [];
  if (detectarManipulacion(transcripcion).length > 0) banderas.push("intento_manipulacion");
  if (confianza !== null && confianza < UMBRAL_BAJA_CONFIANZA) banderas.push("baja_confianza");
  return banderas;
};

/** Result of validating a proposal: either it passes normalized, or it is not saved and says why. */
export type ResultadoValidacionEvaluacion =
  | { readonly valida: true; readonly evaluacion: EvaluacionIa }
  | { readonly valida: false; readonly motivos: ReadonlyArray<string> };

/**
 * Validates the evaluator's proposal: literal evidence from what the servant said, literal moments
 * from the transcript, total recalculated with the weights in force and deterministic flags. When it
 * passes, `evaluacion_invalida` is dropped: the proposal is complete.
 */
export const validarEvaluacion = (
  candidato: EvaluacionIa,
  transcripcion: ReadonlyArray<Pick<MensajePractica, "rol" | "texto" | "marcaTiempo">>,
  rubrica: Rubrica = RUBRICA_VIGENTE,
): ResultadoValidacionEvaluacion => {
  const motivos: Array<string> = [];
  const faltantes = encontrarEvidenciaFaltante(candidato, textoServidor(transcripcion));
  if (faltantes.length > 0) motivos.push(`evidencia inexistente: ${faltantes.join(", ")}`);
  const completa = normalizarTexto(renderizarTranscripcion(transcripcion));
  const momentosFalsos = candidato.momentos.filter(
    (momento) => !completa.includes(normalizarTexto(momento.frase)),
  );
  if (momentosFalsos.length > 0) {
    motivos.push(
      `momento inexistente: ${momentosFalsos.map((momento) => momento.marcaTiempo).join(", ")}`,
    );
  }
  if (motivos.length > 0) return { valida: false, motivos };

  const banderas = unicos([
    ...candidato.banderas.filter((bandera) => bandera !== "evaluacion_invalida"),
    ...banderasDeterministas(transcripcion, candidato.confianza),
  ]);
  return {
    valida: true,
    evaluacion: {
      ...candidato,
      total: totalPonderado(candidato.criterios, rubrica),
      banderas,
    },
  };
};
