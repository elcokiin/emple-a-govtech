// Borrador por revisar con una persona de servicio: estos textos no son definitivos.
import { COMPORTAMIENTOS, type Comportamiento } from "./estados.ts";
import type { Aviso, Clave, Modo } from "./resultado.ts";

/** Texts of one point: what to improve and a phrase the servant could say. */
export interface TextoPunto {
  /** Present only for the six behaviors. */
  readonly fortaleza?: string;
  readonly mejora: string;
  readonly otraForma: string;
}

/** Modes that carry a message. Normal has none and fixed text comes from each protocol. */
export type ModoConTexto = Extract<Modo, "practicaCorta" | "juezNoDisponible" | "revisionDudosa">;

export const MODOS_CON_TEXTO: ReadonlyArray<ModoConTexto> = [
  "practicaCorta",
  "juezNoDisponible",
  "revisionDudosa",
];

const FORTALEZAS: Readonly<Record<Comportamiento, string>> = {
  reconoce: "Reconociste lo que sentía.",
  escucha: "Escuchaste y respondiste lo que te preguntaron.",
  explicaNo: "Explicaste por qué no se puede y qué puede hacer.",
  dicesQueSigue: "Dijiste cuál es el siguiente paso.",
  palabrasClaras: "Usaste palabras claras y sencillas.",
  calmaYCierre: "Mantuviste la calma y cerraste confirmando que quedó claro.",
};

const PUNTOS: Readonly<Record<Clave, TextoPunto>> = {
  reconoce: {
    mejora: "Empieza por lo que siente la persona.",
    otraForma: "Entiendo que sea cansado volver por lo mismo.",
  },
  escucha: {
    mejora: "Responde primero lo que la persona preguntó.",
    otraForma: "Sobre lo que me pregunta, le cuento lo siguiente.",
  },
  explicaNo: {
    mejora: "Explica por qué no se puede y qué puede hacer.",
    otraForma: "Esto no se puede por esta razón, pero sí puede hacer esto otro.",
  },
  dicesQueSigue: {
    mejora: "Di cuál es el siguiente paso, con claridad.",
    otraForma: "Lo que sigue es esto: primero lo uno y luego lo otro.",
  },
  palabrasClaras: {
    mejora: "Usa palabras sencillas, sin términos técnicos.",
    otraForma: "Dicho de forma sencilla: lo que debe hacer es esto.",
  },
  calmaYCierre: {
    mejora: "Cierra confirmando que la persona entendió.",
    otraForma: "¿Quedó claro? Si le queda alguna duda, pregúnteme.",
  },
  trato: {
    mejora: "Un tono cercano ayuda a que la persona se sienta atendida.",
    otraForma: "Con gusto le ayudo, cuénteme qué necesita.",
  },
  datoSinRespaldo: {
    mejora: "Da solo la información que puedas respaldar.",
    otraForma: "Eso no lo tengo confirmado; déjeme verificarlo para darle un dato seguro.",
  },
  errorDelProtocolo: {
    mejora: "Revisa qué pide el protocolo en esta situación.",
    otraForma: "¿Qué necesita usted? Empiezo por lo que me cuenta.",
  },
  faltoLoPropio: {
    mejora: "Piensa qué pide esta situación en particular.",
    otraForma: "Antes de cerrar, ¿le confirmo que esto es lo que necesitaba?",
  },
};

const MODOS: Readonly<Record<ModoConTexto, string>> = {
  practicaCorta: "Aún no hay suficiente para revisar.",
  juezNoDisponible: "No pudimos revisar tu práctica. Puedes intentarlo otra vez.",
  revisionDudosa: "No estamos seguros de esta revisión. Intenta otra práctica.",
};

const AVISOS: Readonly<Record<Aviso, string>> = {
  manipulacion: "Evaluamos solo la atención.",
  datosPersonales: "Tapamos datos de una persona.",
};

/** Texts for an improvement point; strength only exists for the six behaviors. */
export function textoDe(clave: Clave): TextoPunto {
  const mejora = PUNTOS[clave];
  const comportamiento = COMPORTAMIENTOS.find((c) => c === clave);
  return comportamiento === undefined
    ? mejora
    : { ...mejora, fortaleza: FORTALEZAS[comportamiento] };
}

/** Strength text of a behavior. */
export function textoFortaleza(comportamiento: Comportamiento): string {
  return FORTALEZAS[comportamiento];
}

/** Message of a mode that carries one. */
export function textoDeModo(modo: ModoConTexto): string {
  return MODOS[modo];
}

/** Notice shown on top of the result. */
export function textoDeAviso(aviso: Aviso): string {
  return AVISOS[aviso];
}
