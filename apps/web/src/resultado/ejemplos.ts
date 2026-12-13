import { armarResultado, Contexto, Juicio, type Alerta, type Resultado } from "@govtech/juez";
import * as Option from "effect/Option";

/** Which demonstration judgment the selector shows. */
export type CodigoEjemplo = "normal" | "practicaCorta" | "juezNoDisponible" | "revisionDudosa";

export interface Ejemplo {
  readonly codigo: CodigoEjemplo;
  /** Name shown in the selector. */
  readonly nombre: string;
  readonly resultado: Resultado;
}

const CONTEXTO = new Contexto({ huboNegativa: true, huboTenso: false });

const TODO_BIEN = {
  reconoce: "si",
  responde: "si",
  explicaMotivo: "si",
  daOpcion: "si",
  siguientePaso: 3,
  terminoSinExplicar: "no",
  compruebaDudas: "si",
  irrespeto: "no",
  datoSinRespaldo: "no",
  cumplioProtocolo: "si",
  cometioError: "no",
} as const;

const JUICIO_NORMAL = new Juicio({ ...TODO_BIEN, responde: "no", datoSinRespaldo: "si" });
const JUICIO_CORTO = new Juicio({ ...TODO_BIEN });
const JUICIO_DUDOSO = new Juicio({
  ...TODO_BIEN,
  reconoce: "dudoso",
  responde: "dudoso",
  terminoSinExplicar: "dudoso",
  compruebaDudas: "dudoso",
});

const armar = (juicio: Juicio, alertas: ReadonlyArray<Alerta>): Resultado =>
  armarResultado(juicio, CONTEXTO, Option.none(), alertas);

/**
 * Four demonstration judgments, one per way the result screen can look. They are made up: no
 * practice by a real person is behind them. The result is built by `@govtech/juez`.
 */
export const EJEMPLOS: ReadonlyArray<Ejemplo> = [
  { codigo: "normal", nombre: "Práctica normal", resultado: armar(JUICIO_NORMAL, []) },
  {
    codigo: "practicaCorta",
    nombre: "Práctica muy corta",
    resultado: armar(JUICIO_CORTO, ["practicaCorta"]),
  },
  {
    codigo: "juezNoDisponible",
    nombre: "Revisión no disponible",
    resultado: armar(JUICIO_CORTO, ["juezNoDisponible"]),
  },
  {
    codigo: "revisionDudosa",
    nombre: "Revisión con dudas",
    resultado: armar(JUICIO_DUDOSO, []),
  },
];

export function ejemploDe(codigo: CodigoEjemplo): Ejemplo {
  return EJEMPLOS.find((ejemplo) => ejemplo.codigo === codigo) ?? EJEMPLOS[0] ?? sinEjemplos();
}

function sinEjemplos(): never {
  throw new Error("No hay ejemplos de resultado.");
}
