import * as Schema from "effect/Schema";

/**
 * Plain-language verifier (scope §6.4), based on the Manual V3, Cap. I §2.2. It reports findings
 * and never blocks on its own: only `error` findings (non-inclusive terms) fail the checklist.
 */

export const ReglaLenguaje = Schema.Literals([
  "oracion_larga",
  "enunciado_largo",
  "jerga",
  "sustantivacion",
  "legibilidad",
  "no_incluyente",
]);
export type ReglaLenguaje = typeof ReglaLenguaje.Type;

export const Severidad = Schema.Literals(["error", "advertencia"]);

export class Hallazgo extends Schema.Class<Hallazgo>("Hallazgo")({
  regla: ReglaLenguaje,
  severidad: Severidad,
  mensaje: Schema.NonEmptyString,
  fragmento: Schema.String,
  sugerencia: Schema.NullOr(Schema.NonEmptyString),
}) {}

/** What `POST /catalogo/lenguaje-claro/verificar` receives. `enunciado` adds the 280-char limit. */
export const TextoAVerificar = Schema.Struct({
  texto: Schema.String,
  tipo: Schema.optionalKey(Schema.Literals(["general", "enunciado"])),
});
export type TextoAVerificar = typeof TextoAVerificar.Type;

export const MAX_PALABRAS_ORACION = 25;
export const MAX_CARACTERES_ENUNCIADO = 280;
export const MIN_LEGIBILIDAD = 60;
/** Below this many words the readability index is too noisy to report. */
const MIN_PALABRAS_LEGIBILIDAD = 20;

/** Legalisms and jargon with a plainer alternative. Configurable: pass another list. */
export const JERGA: ReadonlyArray<readonly [expresion: string, sugerencia: string]> = [
  ["en virtud de", "por"],
  ["so pena de", "si no, se aplicará"],
  ["dar inicio a", "iniciar"],
  ["dar cumplimiento a", "cumplir"],
  ["hacer entrega de", "entregar"],
  ["a efectos de", "para"],
  ["en aras de", "para"],
  ["toda vez que", "porque"],
  ["en el evento de que", "si"],
  ["con el fin de", "para"],
  ["de conformidad con", "según"],
  ["el suscrito", "yo"],
  ["proceder a", "use directamente el verbo"],
];

/**
 * Terms the Manual V3 asks to avoid, with the term it recommends (Cap. III §1.3, §1.9, §1.10).
 * Each one is an error: it can hurt the person it names.
 */
export const TERMINOS_NO_INCLUYENTES: ReadonlyArray<
  readonly [termino: string, alternativa: string]
> = [
  ["indigente", "persona habitante de calle"],
  ["desechable", "persona habitante de calle"],
  ["gamín", "persona habitante de calle"],
  ["minusválido", "persona con discapacidad"],
  ["minusválida", "persona con discapacidad"],
  ["inválido", "persona con discapacidad"],
  ["inválida", "persona con discapacidad"],
  ["lisiado", "persona con discapacidad"],
  ["lisiada", "persona con discapacidad"],
  ["persona en condición de discapacidad", "persona con discapacidad"],
  ["anciano", "persona mayor"],
  ["anciana", "persona mayor"],
  ["cucho", "persona mayor"],
  ["cucha", "persona mayor"],
  ["tercera edad", "persona mayor"],
  ["adulto mayor", "persona mayor"],
  ["abuelita", "el nombre de la persona, o «señora»"],
  ["abuelito", "el nombre de la persona, o «señor»"],
];

// ---------------------------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------------------------

const LETRA = "\\p{L}";

const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/** Whole-word, case-insensitive matcher that respects accented letters. */
const palabraCompleta = (expresion: string) =>
  new RegExp(`(?<!${LETRA})${escaparRegex(expresion)}(?!${LETRA})`, "giu");

const palabras = (texto: string): ReadonlyArray<string> =>
  texto.match(/\p{L}+(?:['’-]\p{L}+)*/gu) ?? [];

const oraciones = (texto: string): ReadonlyArray<string> =>
  texto
    .split(/(?<=[.!?…])\s+|\n+/u)
    .map((oracion) => oracion.trim())
    .filter((oracion) => palabras(oracion).length > 0);

const FUERTES = "aeoáéó";
const DEBILES_ACENTUADAS = "íú";

/**
 * Spanish syllables of a word, by vowel groups: two strong vowels, or a strong one next to an
 * accented weak one, are a hiatus and count twice. An approximation that is good enough for an
 * index that only produces a warning.
 */
export const silabas = (palabra: string): number => {
  const letras = palabra.toLowerCase().normalize("NFC");
  let cuenta = 0;
  let anterior = "";
  for (const letra of letras) {
    const esVocal = "aeiouáéíóúü".includes(letra);
    if (!esVocal) {
      anterior = "";
      continue;
    }
    const hiato =
      anterior !== "" &&
      ((FUERTES.includes(anterior) && FUERTES.includes(letra)) ||
        DEBILES_ACENTUADAS.includes(anterior) ||
        DEBILES_ACENTUADAS.includes(letra));
    if (anterior === "" || hiato) {
      cuenta += 1;
    }
    anterior = letra;
  }
  return Math.max(1, cuenta);
};

/**
 * Fernández-Huerta readability: 206.84 − 0.60·P − 1.02·F, with P the syllables per 100 words and F
 * the average words per sentence. F is read as words per sentence, as in Flesch's formula that
 * Fernández-Huerta adapted; read as sentences per 100 words, shorter sentences would score worse.
 */
export const legibilidadFernandezHuerta = (texto: string): number => {
  const lista = palabras(texto);
  if (lista.length === 0) {
    return 100;
  }
  const silabasPor100 =
    (lista.reduce((suma, palabra) => suma + silabas(palabra), 0) / lista.length) * 100;
  const palabrasPorOracion = lista.length / Math.max(1, oraciones(texto).length);
  return 206.84 - 0.6 * silabasPor100 - 1.02 * palabrasPorOracion;
};

// ---------------------------------------------------------------------------------------------
// Verifier
// ---------------------------------------------------------------------------------------------

const SUSTANTIVACION =
  /\b(?:realizar|realiza|realice|efectuar|efectúe|llevar a cabo|lleve a cabo|hacer|haga)\s+(?:la|el|una|un|las|los)\s+(\p{L}+(?:ción|sión|miento|cia|aje))(?!\p{L})/giu;

const recorte = (texto: string, maximo = 80) =>
  texto.length <= maximo ? texto : `${texto.slice(0, maximo - 1).trimEnd()}…`;

/**
 * Findings for a text. `tipo: "enunciado"` also checks the card length limit. The jargon list can
 * be replaced, as the scope asks for a configurable list.
 */
export const verificarLenguajeClaro = (
  entrada: TextoAVerificar,
  jerga: ReadonlyArray<readonly [string, string]> = JERGA,
): ReadonlyArray<Hallazgo> => {
  const texto = entrada.texto;
  const hallazgos: Array<Hallazgo> = [];

  for (const [termino, alternativa] of TERMINOS_NO_INCLUYENTES) {
    for (const coincidencia of texto.matchAll(palabraCompleta(termino))) {
      hallazgos.push(
        new Hallazgo({
          regla: "no_incluyente",
          severidad: "error",
          mensaje: `«${coincidencia[0]}» es un término que el Manual pide evitar`,
          fragmento: coincidencia[0],
          sugerencia: alternativa,
        }),
      );
    }
  }

  for (const [expresion, sugerencia] of jerga) {
    for (const coincidencia of texto.matchAll(palabraCompleta(expresion))) {
      hallazgos.push(
        new Hallazgo({
          regla: "jerga",
          severidad: "advertencia",
          mensaje: `«${coincidencia[0]}» es una expresión legal o rebuscada`,
          fragmento: coincidencia[0],
          sugerencia,
        }),
      );
    }
  }

  for (const coincidencia of texto.matchAll(SUSTANTIVACION)) {
    hallazgos.push(
      new Hallazgo({
        regla: "sustantivacion",
        severidad: "advertencia",
        mensaje: "Use el verbo en lugar de un sustantivo con «realizar» o «hacer»",
        fragmento: coincidencia[0],
        sugerencia: `el verbo de «${coincidencia[1] ?? ""}»`,
      }),
    );
  }

  for (const oracion of oraciones(texto)) {
    const cantidad = palabras(oracion).length;
    if (cantidad > MAX_PALABRAS_ORACION) {
      hallazgos.push(
        new Hallazgo({
          regla: "oracion_larga",
          severidad: "advertencia",
          mensaje: `Oración de ${cantidad} palabras; el máximo sugerido es ${MAX_PALABRAS_ORACION}`,
          fragmento: recorte(oracion),
          sugerencia: "Divídala en dos o más oraciones",
        }),
      );
    }
  }

  if (entrada.tipo === "enunciado" && texto.length > MAX_CARACTERES_ENUNCIADO) {
    hallazgos.push(
      new Hallazgo({
        regla: "enunciado_largo",
        severidad: "advertencia",
        mensaje: `El enunciado tiene ${texto.length} caracteres; el máximo es ${MAX_CARACTERES_ENUNCIADO}`,
        fragmento: recorte(texto),
        sugerencia: "Acorte el enunciado",
      }),
    );
  }

  if (palabras(texto).length >= MIN_PALABRAS_LEGIBILIDAD) {
    const indice = legibilidadFernandezHuerta(texto);
    if (indice < MIN_LEGIBILIDAD) {
      hallazgos.push(
        new Hallazgo({
          regla: "legibilidad",
          severidad: "advertencia",
          mensaje: `Legibilidad Fernández-Huerta de ${Math.round(indice)}; se sugiere 60 o más`,
          fragmento: recorte(texto),
          sugerencia: "Use palabras más cortas y oraciones más breves",
        }),
      );
    }
  }

  return hallazgos;
};

/** True when a text has no `error` finding. */
export const sinErroresDeLenguaje = (texto: string): boolean =>
  verificarLenguajeClaro({ texto }).every((hallazgo) => hallazgo.severidad !== "error");
