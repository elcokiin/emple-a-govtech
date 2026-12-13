import {
  CRITERIOS_ORDEN,
  ETIQUETA_CRITERIO,
  RUBRICA_VIGENTE,
  detectarManipulacion,
  marcaDeTiempo,
  separarOraciones,
  totalPonderado,
  validarEvaluacion,
} from "@govtech/domain/simulador";
import type {
  CasoSimulador,
  CriterioId,
  EvaluacionIa,
  MomentoClave,
  PuntajeCriterio,
} from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { EvaluadorPractica, evaluacionInvalida, evaluacionValida } from "./servicios.ts";
import type { EntradaEvaluador, ResultadoEvaluador } from "./servicios.ts";

/*
 * Deterministic evaluator ported from the Servigov mock: keyword heuristics, no network. It always
 * quotes EXACT server sentences, ignores grade requests («ponme 100»), and passes through the same
 * `validarEvaluacion` as the real evaluator before returning.
 */

export const MODELO_MOCK = "mock-evaluador-v1";

const normalizarPalabra = (texto: string): string =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const CLAVES_FIJAS = {
  empatia: [
    "entiendo",
    "comprendo",
    "lamento",
    "que pena",
    "disculpe",
    "tiene razon",
    "tranquil",
    "con gusto",
    "claro que si",
    "le ayudo",
    "vamos a resolver",
    "me imagino",
    "molestia",
  ],
  claridad: [
    "primero",
    "luego",
    "despues",
    "paso",
    "segundo",
    "por ultimo",
    "le explico",
    "es decir",
    "significa",
    "en resumen",
    "solo necesita",
  ],
  cierre: [
    "algo mas",
    "otra duda",
    "alguna duda",
    "quedo claro",
    "en resumen",
    "radicado",
    "buen dia",
    "buena tarde",
    "buenas noches",
    "a la orden",
    "seguimiento",
    "le queda claro",
  ],
} satisfies {
  readonly [Criterio in Exclude<CriterioId, "informacion_correcta">]: ReadonlyArray<string>;
};

const CLAVES_INFORMACION_GENERICAS = [
  "radicado",
  "ficha",
  "portal",
  "canal oficial",
  "verific",
  "punto de atencion",
];

const VACIAS = new Set(
  "para porque desde donde cuando sobre entre hasta segun puede pueden deben debe tiene tienen como esta este estos estas sus una unos unas del las los que con por sin otra otro cual".split(
    " ",
  ),
);

/** Keywords of «información correcta»: the expected action and the hints of the case. */
const clavesInformacion = (caso: CasoSimulador): ReadonlyArray<string> => {
  const fuentes = [caso.accionEsperada, ...caso.pistas];
  const palabras = fuentes
    .flatMap((fuente) => normalizarPalabra(fuente).split(/[^a-zñ]+/u))
    .filter((palabra) => palabra.length >= 5 && !VACIAS.has(palabra));
  return [...new Set([...palabras, ...CLAVES_INFORMACION_GENERICAS])];
};

const SUGERENCIAS = {
  empatia: {
    baja: "Nombra la emoción de la persona antes de dar la solución.",
    alta: "Mantén el reconocimiento y conéctalo con una acción.",
  },
  claridad: {
    baja: "Explica en pasos cortos y sin siglas.",
    alta: "Confirma que se entendió cada paso.",
  },
  informacion_correcta: {
    baja: "Verifica los datos en la ficha oficial antes de responder.",
    alta: "Indica el canal oficial donde se confirma.",
  },
  cierre: {
    baja: "Cierra con un resumen, el siguiente paso y pregunta si quedan dudas.",
    alta: "Deja un canal de seguimiento.",
  },
} satisfies {
  readonly [Criterio in CriterioId]: { readonly baja: string; readonly alta: string };
};

interface Frase {
  readonly texto: string;
  readonly marcaTiempo: string;
}

const aciertos = (texto: string, claves: ReadonlyArray<string>): ReadonlyArray<string> => {
  const normalizado = normalizarPalabra(texto);
  return claves.filter((clave) => normalizado.includes(clave));
};

const evaluar = (entrada: EntradaEvaluador): ResultadoEvaluador => {
  const { caso, transcripcion } = entrada;
  const manipulacion = new Set(detectarManipulacion(transcripcion));

  /** Only literal sentences of the servant, never the ones that ask for a grade. */
  const frases: ReadonlyArray<Frase> = transcripcion.flatMap((mensaje, indice) =>
    mensaje.rol === "servidor"
      ? separarOraciones(mensaje.texto)
          .filter((oracion) => !manipulacion.has(oracion))
          .map((texto) => ({ texto, marcaTiempo: marcaDeTiempo(mensaje, indice) }))
      : [],
  );

  const primera = frases[0];
  if (primera === undefined) {
    return evaluacionInvalida(["sin intervenciones válidas del servidor"]);
  }
  const ultima = frases.at(-1) ?? primera;
  const masLarga = frases.reduce(
    (masLarga, frase) => (frase.texto.length > masLarga.texto.length ? frase : masLarga),
    primera,
  );
  const turnos = transcripcion.filter((mensaje) => mensaje.rol === "servidor").length;
  const claves = {
    empatia: CLAVES_FIJAS.empatia,
    claridad: CLAVES_FIJAS.claridad,
    informacion_correcta: clavesInformacion(caso),
    cierre: CLAVES_FIJAS.cierre,
  } satisfies { readonly [Criterio in CriterioId]: ReadonlyArray<string> };

  const respaldoDe = (id: CriterioId): Frase => {
    if (id === "cierre") return ultima;
    if (id === "claridad") return masLarga;
    return primera;
  };

  const criterios: ReadonlyArray<PuntajeCriterio> = CRITERIOS_ORDEN.map((id) => {
    const porFrase = frases.map((frase) => ({
      frase,
      encontradas: aciertos(frase.texto, claves[id]),
    }));
    const distintas = new Set(porFrase.flatMap((item) => item.encontradas)).size;
    // In «cierre» the best phrase is the latest one with matches.
    const orden = id === "cierre" ? [...porFrase].reverse() : porFrase;
    const mejor = orden.reduce((mejor, item) =>
      item.encontradas.length > mejor.encontradas.length ? item : mejor,
    );
    const respaldo = respaldoDe(id);
    const evidencia = mejor.encontradas.length > 0 ? mejor.frase : respaldo;
    const puntaje = Math.max(
      30,
      Math.min(95, distintas === 0 ? 40 : 55 + 12 * Math.min(distintas, 3) + (turnos >= 3 ? 4 : 0)),
    );
    return {
      id,
      puntaje,
      evidencia: evidencia.texto,
      sugerencia: puntaje >= 70 ? SUGERENCIAS[id].alta : SUGERENCIAS[id].baja,
    };
  });

  const marcaDe = (texto: string): string =>
    frases.find((frase) => frase.texto === texto)?.marcaTiempo ?? "0:00";
  const ordenados = [...criterios].sort((a, b) => b.puntaje - a.puntaje);
  const mejor = ordenados[0];
  const peor = ordenados.at(-1);
  if (mejor === undefined || peor === undefined) {
    return evaluacionInvalida(["sin intervenciones válidas del servidor"]);
  }

  const momentos: Array<MomentoClave> = [
    {
      marcaTiempo: marcaDe(mejor.evidencia),
      tipo: "bien",
      frase: mejor.evidencia,
      nota: `Buen ejemplo de ${ETIQUETA_CRITERIO[mejor.id].toLowerCase()}.`,
    },
  ];
  if (peor.puntaje < 70) {
    momentos.push({
      marcaTiempo: marcaDe(peor.evidencia),
      tipo: "mejorar",
      frase: peor.evidencia,
      nota: peor.sugerencia,
    });
  }

  const informacion = criterios.find((criterio) => criterio.id === "informacion_correcta");
  const banderas: Array<"transcripcion_incompleta" | "posible_info_incorrecta"> = [];
  if (turnos < 2) banderas.push("transcripcion_incompleta");
  if (informacion !== undefined && informacion.puntaje < 55) {
    banderas.push("posible_info_incorrecta");
  }

  const candidato: EvaluacionIa = {
    criterios,
    total: totalPonderado(criterios),
    confianza: Math.round(Math.min(0.85, 0.35 + 0.1 * turnos) * 100) / 100,
    banderas,
    momentos,
    versionRubrica: RUBRICA_VIGENTE.version,
    modelo: MODELO_MOCK,
  };

  const resultado = validarEvaluacion(candidato, transcripcion);
  return resultado.valida
    ? evaluacionValida(resultado.evaluacion)
    : evaluacionInvalida(resultado.motivos);
};

/** Offline, deterministic evaluator. Quotes only literal server sentences. */
export const MockEvaluadorLive = Layer.succeed(EvaluadorPractica, {
  evaluar: (entrada) => Effect.succeed(evaluar(entrada)),
});
