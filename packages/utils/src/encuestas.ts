/** Fewer answers than this and nobody sees numbers, so no one can guess who answered. */
export const MINIMO_RESPUESTAS = 5;

type Respuesta = {
  readonly trato: number;
  readonly quedoClaroQueSigue: boolean;
  readonly resolvio: "si" | "me_dijeron_a_donde_ir" | "no";
};

export type ResumenEncuestas =
  | { readonly disponible: false; readonly faltan: number }
  | {
      readonly disponible: true;
      readonly respuestas: number;
      readonly tratoPromedio: number;
      readonly claroQueSiguePct: number;
      readonly resueltoPct: number;
    };

function porcentaje(parte: number, total: number): number {
  return Math.round((parte / total) * 100);
}

/**
 * Summarises citizen survey answers. Below the minimum it returns no numbers at all. "Where to
 * go" counts as resolved, because good guidance is part of a good attention.
 */
export function resumenEncuestas(respuestas: ReadonlyArray<Respuesta>): ResumenEncuestas {
  const total = respuestas.length;
  if (total < MINIMO_RESPUESTAS) {
    return { disponible: false, faltan: MINIMO_RESPUESTAS - total };
  }

  const trato = respuestas.reduce((suma, respuesta) => suma + respuesta.trato, 0);
  const claros = respuestas.filter((respuesta) => respuesta.quedoClaroQueSigue).length;
  const resueltas = respuestas.filter((respuesta) => respuesta.resolvio !== "no").length;

  return {
    disponible: true,
    respuestas: total,
    tratoPromedio: Math.round((trato / total) * 10) / 10,
    claroQueSiguePct: porcentaje(claros, total),
    resueltoPct: porcentaje(resueltas, total),
  };
}
