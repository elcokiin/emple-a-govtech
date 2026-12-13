import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import {
  COMPORTAMIENTOS,
  estadosDe,
  type Contexto,
  type Juicio,
  type Respuesta,
} from "./estados.ts";
import type { Protocolo } from "./protocolos.ts";

/** What the result screen shows. */
export const Modo = Schema.Literals([
  "normal",
  "practicaCorta",
  "juezNoDisponible",
  "revisionDudosa",
  "textoFijo",
]);
export type Modo = typeof Modo.Type;

/** Key of a strength or improvement point: a behavior or one of four extra points. */
export const Clave = Schema.Literals([
  ...COMPORTAMIENTOS,
  "trato",
  "datoSinRespaldo",
  "errorDelProtocolo",
  "faltoLoPropio",
]);
export type Clave = typeof Clave.Type;

/** Notices shown on top of the result in any mode except fixed text. */
export const Aviso = Schema.Literals(["manipulacion", "datosPersonales"]);
export type Aviso = typeof Aviso.Type;

/** Alerts the code raises around the judge: some set the mode, some become notices. */
export const Alerta = Schema.Literals([
  "practicaCorta",
  "juezNoDisponible",
  "manipulacion",
  "datosPersonales",
]);
export type Alerta = typeof Alerta.Type;

/** One improvement point. The page is cited as the Manual only when citaManual is true. */
export class Punto extends Schema.Class<Punto>("Punto")({
  /** False when the text is our guidance, not a quote from the Manual. */
  citaManual: Schema.Boolean,
  clave: Clave,
  pagina: Schema.optional(Schema.Number),
  /** Protocol id (e.g. "C14"); only on errorDelProtocolo and faltoLoPropio when there is a protocol. */
  protocoloId: Schema.optional(Schema.String),
}) {}

/** The result screen model: at most one strength and two improvements. */
export class Resultado extends Schema.Class<Resultado>("Resultado")({
  modo: Modo,
  fortaleza: Schema.optional(Clave),
  mejoras: Schema.Array(Punto),
  avisos: Schema.Array(Aviso),
}) {}

const MAX_MEJORAS = 2;
const DUDOSAS_PARA_REVISION = 4;

function contarDudosas(
  juicio: Juicio,
  contexto: Contexto,
  protocolo: Option.Option<Protocolo>,
): number {
  const siempre: ReadonlyArray<Respuesta> = [
    juicio.reconoce,
    juicio.responde,
    juicio.terminoSinExplicar,
    juicio.compruebaDudas,
    juicio.irrespeto,
    juicio.datoSinRespaldo,
  ];
  const deNegativa: ReadonlyArray<Respuesta> = contexto.huboNegativa
    ? [juicio.explicaMotivo, juicio.daOpcion]
    : [];
  const deProtocolo: ReadonlyArray<Respuesta> = Option.isSome(protocolo)
    ? [juicio.cumplioProtocolo, juicio.cometioError]
    : [];
  const dudosas = [...siempre, ...deNegativa, ...deProtocolo].filter(
    (respuesta) => respuesta === "dudoso",
  ).length;
  const tensoSinReaccion = contexto.huboTenso && juicio.reaccionTenso === undefined;
  return dudosas + (tensoSinReaccion ? 1 : 0);
}

function modoDe(
  juicio: Juicio,
  contexto: Contexto,
  protocolo: Option.Option<Protocolo>,
  alertas: ReadonlyArray<Alerta>,
): Modo {
  if (Option.exists(protocolo, (p) => p.modo === "textoFijo")) {
    return "textoFijo";
  }
  if (alertas.includes("juezNoDisponible")) {
    return "juezNoDisponible";
  }
  if (alertas.includes("practicaCorta")) {
    return "practicaCorta";
  }
  if (contarDudosas(juicio, contexto, protocolo) >= DUDOSAS_PARA_REVISION) {
    return "revisionDudosa";
  }
  return "normal";
}

function avisosDe(modo: Modo, alertas: ReadonlyArray<Alerta>): ReadonlyArray<Aviso> {
  if (modo === "textoFijo") {
    return [];
  }
  const avisos: Array<Aviso> = [];
  if (alertas.includes("manipulacion")) {
    avisos.push("manipulacion");
  }
  if (alertas.includes("datosPersonales")) {
    avisos.push("datosPersonales");
  }
  return avisos;
}

function puntosDelProtocolo(juicio: Juicio, protocolo: Option.Option<Protocolo>): Array<Punto> {
  const puntos: Array<Punto> = [];
  if (Option.isSome(protocolo)) {
    const { errorSalDelManual, pagina, id: protocoloId } = protocolo.value;
    if (juicio.cometioError === "si") {
      if (errorSalDelManual) {
        puntos.push(
          new Punto({ citaManual: true, clave: "errorDelProtocolo", pagina, protocoloId }),
        );
      } else {
        puntos.push(new Punto({ citaManual: false, clave: "errorDelProtocolo", protocoloId }));
      }
    }
    if (juicio.cumplioProtocolo === "no") {
      puntos.push(new Punto({ citaManual: true, clave: "faltoLoPropio", pagina, protocoloId }));
    }
    return puntos;
  }
  if (juicio.cometioError === "si") {
    puntos.push(new Punto({ citaManual: false, clave: "trato" }));
  }
  if (juicio.cumplioProtocolo === "no") {
    puntos.push(new Punto({ citaManual: false, clave: "faltoLoPropio" }));
  }
  return puntos;
}

function mejorasDe(
  juicio: Juicio,
  contexto: Contexto,
  protocolo: Option.Option<Protocolo>,
): ReadonlyArray<Punto> {
  const candidatos: Array<Punto> = [];
  if (juicio.irrespeto === "si") {
    candidatos.push(new Punto({ citaManual: false, clave: "trato" }));
  }
  if (juicio.datoSinRespaldo === "si") {
    candidatos.push(new Punto({ citaManual: false, clave: "datoSinRespaldo" }));
  }
  for (const punto of puntosDelProtocolo(juicio, protocolo)) {
    if (!candidatos.some((existente) => existente.clave === punto.clave)) {
      candidatos.push(punto);
    }
  }
  const estados = estadosDe(juicio, contexto);
  for (const comportamiento of COMPORTAMIENTOS) {
    if (estados[comportamiento] === "mejorar") {
      candidatos.push(new Punto({ citaManual: false, clave: comportamiento }));
    }
  }
  return candidatos.slice(0, MAX_MEJORAS);
}

function fortalezaDe(juicio: Juicio, contexto: Contexto): Clave | undefined {
  const estados = estadosDe(juicio, contexto);
  return COMPORTAMIENTOS.find((comportamiento) => estados[comportamiento] === "logrado");
}

/** Builds the result screen model from the judgment, the context, the protocol and the alerts. */
export function armarResultado(
  juicio: Juicio,
  contexto: Contexto,
  protocolo: Option.Option<Protocolo>,
  alertas: ReadonlyArray<Alerta>,
): Resultado {
  const modo = modoDe(juicio, contexto, protocolo, alertas);
  const avisos = avisosDe(modo, alertas);
  if (modo !== "normal") {
    return new Resultado({ modo, mejoras: [], avisos });
  }
  const fortaleza = fortalezaDe(juicio, contexto);
  const mejoras = mejorasDe(juicio, contexto, protocolo);
  if (fortaleza === undefined) {
    return new Resultado({ modo, mejoras, avisos });
  }
  return new Resultado({ modo, fortaleza, mejoras, avisos });
}
