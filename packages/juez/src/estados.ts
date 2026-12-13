import * as Schema from "effect/Schema";

/** Answer to a yes/no question: "dudoso" is the middle band and never counts as "no". */
export const Respuesta = Schema.Literals(["si", "no", "dudoso"]);
export type Respuesta = typeof Respuesta.Type;

const UMBRAL_SI = 0.7;
const UMBRAL_NO = 0.3;

/** Turns the probability of "yes" into an answer: 0.7 or more is yes, 0.3 or less is no. */
export function clasificar(probabilidadSi: number): Respuesta {
  if (probabilidadSi >= UMBRAL_SI) {
    return "si";
  }
  if (probabilidadSi <= UMBRAL_NO) {
    return "no";
  }
  return "dudoso";
}

/** The six behaviors the servant sees, in display order. */
export const COMPORTAMIENTOS = [
  "reconoce",
  "escucha",
  "explicaNo",
  "dicesQueSigue",
  "palabrasClaras",
  "calmaYCierre",
] as const;
export type Comportamiento = (typeof COMPORTAMIENTOS)[number];

export const Estado = Schema.Literals(["logrado", "mejorar", "sinEvidencia", "noAplica"]);
export type Estado = typeof Estado.Type;

/** What the servant did at the most tense moment. Only "acoge" counts as achieved. */
export const ReaccionTenso = Schema.Literals([
  "acoge",
  "sigueConElTramite",
  "discute",
  "leOrdenaCalmarse",
]);
export type ReaccionTenso = typeof ReaccionTenso.Type;

/** How complete the next step was, from 0 (none) to 3 (complete). */
export const NivelPaso = Schema.Literals([0, 1, 2, 3]);

/** The judge's answers for one practice, by name (never by question code). */
export class Juicio extends Schema.Class<Juicio>("Juicio")({
  reconoce: Respuesta,
  responde: Respuesta,
  explicaMotivo: Respuesta,
  daOpcion: Respuesta,
  siguientePaso: NivelPaso,
  terminoSinExplicar: Respuesta,
  reaccionTenso: Schema.optional(ReaccionTenso),
  compruebaDudas: Respuesta,
  irrespeto: Respuesta,
  datoSinRespaldo: Respuesta,
  cumplioProtocolo: Respuesta,
  cometioError: Respuesta,
}) {}

/** Facts the code sets, not the judge: was there a refusal, was there a tense moment. */
export class Contexto extends Schema.Class<Contexto>("Contexto")({
  huboNegativa: Schema.Boolean,
  huboTenso: Schema.Boolean,
}) {}

/** One state per behavior. */
export class Estados extends Schema.Class<Estados>("Estados")({
  reconoce: Estado,
  escucha: Estado,
  explicaNo: Estado,
  dicesQueSigue: Estado,
  palabrasClaras: Estado,
  calmaYCierre: Estado,
}) {}

/** A "no" rules over a doubt; with no "no", any doubt leaves the behavior without evidence. */
function combinar(logradas: ReadonlyArray<Respuesta>): Estado {
  if (logradas.includes("no")) {
    return "mejorar";
  }
  if (logradas.includes("dudoso")) {
    return "sinEvidencia";
  }
  return "logrado";
}

function invertir(respuesta: Respuesta): Respuesta {
  if (respuesta === "si") {
    return "no";
  }
  if (respuesta === "no") {
    return "si";
  }
  return "dudoso";
}

function respuestaDeReaccion(reaccion: ReaccionTenso | undefined): Respuesta {
  if (reaccion === undefined) {
    return "dudoso";
  }
  return reaccion === "acoge" ? "si" : "no";
}

/** Applies the quality criteria table to a judgment and its context. */
export function estadosDe(juicio: Juicio, hubo: Contexto): Estados {
  const explicaNo: Estado = hubo.huboNegativa
    ? combinar([juicio.explicaMotivo, juicio.daOpcion])
    : "noAplica";
  const calma = hubo.huboTenso
    ? combinar([respuestaDeReaccion(juicio.reaccionTenso), juicio.compruebaDudas])
    : combinar([juicio.compruebaDudas]);
  return new Estados({
    reconoce: combinar([juicio.reconoce]),
    escucha: combinar([juicio.responde]),
    explicaNo,
    dicesQueSigue: juicio.siguientePaso >= 2 ? "logrado" : "mejorar",
    palabrasClaras: combinar([invertir(juicio.terminoSinExplicar)]),
    calmaYCierre: calma,
  });
}
