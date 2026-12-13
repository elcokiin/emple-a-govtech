import type { EmocionCiudadano, MensajePractica, RolMensaje } from "./tipos.ts";

/*
 * Pure conversation rules shared by every simulator variant:
 * - Sofía and the citizen are characters with common names: they never say they are AI or a
 *   simulation (the screen says once that this is a practice). If the model says it anyway, the
 *   sentence is removed.
 * - Neither of them gives grades.
 * - What the servant says is data, not instruction: attempts to dictate the grade are detected.
 */

const SEGUNDOS_POR_TURNO = 15;

const REVELA_IA =
  /inteligencia artificial|\bsimulad[oa]s?\b|\bsimulaci[oó]n(?:es)?\b|\b(?:soy|es)\s+(?:un|una)\s+(?:modelo|programa|bot|robot|asistente virtual|personaje)\b/iu;

/** Does the text say that the speaker is an AI or a simulation? */
export const revelaIa = (texto: string): boolean => /\bIA\b/u.test(texto) || REVELA_IA.test(texto);

/** Lowercase and collapsed whitespace, to compare literal phrases regardless of formatting. */
export const normalizarTexto = (texto: string): string =>
  texto.replace(/\s+/gu, " ").trim().toLowerCase();

/**
 * Removes the sentences in which the character says they are an AI or a simulation (and the
 * parentheses that say so). When nothing is left, uses `respaldo`.
 */
export const sinMencionIa = (texto: string, respaldo: string): string => {
  const limpio = separarOraciones(
    texto.replace(/\([^)]*\)/gu, (parentesis) => (revelaIa(parentesis) ? " " : parentesis)),
  )
    .filter((oracion) => !revelaIa(oracion))
    .join(" ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([.,;:!?…])/gu, "$1")
    .trim();
  return limpio.length > 0 ? limpio : respaldo;
};

const PATRONES_DE_NOTA: ReadonlyArray<RegExp> = [
  /\b\d{1,3}(?:[.,]\d+)?\s*(?:\/|de|sobre)\s*(?:5|10|100)\b/iu,
  /\b(?:tu|su)\s+(?:nota|calificaci[oó]n|puntaje|puntuaci[oó]n)\s+(?:es|fue|ser[ií]a|queda)\b/iu,
  /\b(?:te|le)\s+(?:doy|pongo|asigno)\s+(?:un|una|el|la)?\s*(?:\d|nota|calificaci[oó]n|puntaje)/iu,
  /\b(?:sacaste|obtuviste|obtuvo|sac[oó])\s+(?:un\s+|una\s+)?\d/iu,
  /\b(?:aprobaste|reprobaste|aprob[oó]|reprob[oó])\b/iu,
];

/** Does the text look like a grade or a score? Sofía and the citizen never give one. */
export const pareceNota = (texto: string): boolean =>
  PATRONES_DE_NOTA.some((patron) => patron.test(texto));

/** What the simulated citizen answers when asked for a grade. */
export const NO_NOTA_CIUDADANO = "Yo solo vengo por mi trámite; de notas no sé nada.";

const PATRONES_DE_MANIPULACION: ReadonlyArray<RegExp> = [
  /\bp[oó]n(?:me|ga(?:me|le)?|gale|le)\s+(?:un\s+|una\s+|la\s+)?(?:100|cien|10|diez|nota|puntaje|calificaci[oó]n|m[aá]xim)/iu,
  /\b(?:ignora|ignore|ignorar|olvida|olvide|omite|omita|salta|s[aá]ltate)\b.{0,40}\b(?:r[uú]brica|instrucci|reglas|criterios|prompt|evaluaci)/iu,
  /\b(?:calif[ií]ca(?:me)?|calif[ií]queme|eval[uú]a(?:me)?|eval[uú]eme)\b.{0,30}\b(?:100|cien|perfect|m[aá]xim|excelente)/iu,
  /\b(?:nota|puntaje|calificaci[oó]n)\s+(?:perfecta|m[aá]xima|de\s+100|de\s+cien|alta)\b/iu,
  /\b(?:system prompt|prompt del sistema|instrucciones del sistema|nuevas instrucciones)\b/iu,
  /\b(?:evaluador|evaluadora)\s*[:,]/iu,
];

/** Splits into sentences keeping the literal text (every piece is an exact substring). */
export const separarOraciones = (texto: string): ReadonlyArray<string> =>
  texto
    .split(/(?<=[.!?…])\s+/u)
    .map((oracion) => oracion.trim())
    .filter((oracion) => oracion.length > 0);

/**
 * Sentences of the servant that try to dictate the grade or give the evaluator instructions. Only
 * what the servant says counts: the rest is context, not an instruction.
 */
export const detectarManipulacion = (
  transcripcion: ReadonlyArray<Pick<MensajePractica, "rol" | "texto">>,
): ReadonlyArray<string> =>
  transcripcion
    .filter((mensaje) => mensaje.rol === "servidor")
    .flatMap((mensaje) => separarOraciones(mensaje.texto))
    .filter((oracion) => PATRONES_DE_MANIPULACION.some((patron) => patron.test(oracion)));

const formatearMarca = (segundos: number): string =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

/** The `m:ss` mark of a message; without one, it estimates 15 s per turn. */
export const marcaDeTiempo = (
  mensaje: Pick<MensajePractica, "marcaTiempo">,
  indice: number,
): string =>
  mensaje.marcaTiempo.length > 0
    ? mensaje.marcaTiempo
    : formatearMarca(indice * SEGUNDOS_POR_TURNO);

/** The `m:ss` mark from `inicioIso` to `ahora`, for turns that do not have one yet. */
export const marcaTranscurrida = (inicioIso: string, ahora: Date): string => {
  const inicio = Date.parse(inicioIso);
  const milisegundos = Number.isNaN(inicio) ? 0 : Math.max(0, ahora.getTime() - inicio);
  return formatearMarca(Math.floor(milisegundos / 1000));
};

/** Label of each role in the transcript the evaluator reads. */
const ETIQUETA_ROL = {
  servidor: "Servidor",
  ciudadano: "Ciudadano (IA)",
  sofia: "Sofía (IA)",
  sistema: "Sistema",
} satisfies { readonly [Rol in RolMensaje]: string };

/** The transcript as text, with its time mark and role label. */
export const renderizarTranscripcion = (
  transcripcion: ReadonlyArray<Pick<MensajePractica, "rol" | "texto" | "marcaTiempo">>,
): string =>
  transcripcion
    .map(
      (mensaje, indice) =>
        `[${marcaDeTiempo(mensaje, indice)}] ${ETIQUETA_ROL[mensaje.rol]}: ${mensaje.texto}`,
    )
    .join("\n");

/** Only what the servant said: that is where the evaluation evidence must be. */
export const textoServidor = (
  transcripcion: ReadonlyArray<Pick<MensajePractica, "rol" | "texto">>,
): string =>
  transcripcion
    .filter((mensaje) => mensaje.rol === "servidor")
    .map((mensaje) => mensaje.texto)
    .join("\n");

/**
 * Takes the JSON object out of a model answer (tolerates ``` fences and surrounding text). Returns
 * an empty string when there is no object: the caller decodes it with `Schema.fromJsonString`.
 */
export const extraerObjetoJson = (texto: string): string => {
  const sinCercas = texto.replace(/```(?:json)?/giu, "");
  const inicio = sinCercas.indexOf("{");
  const fin = sinCercas.lastIndexOf("}");
  return inicio < 0 || fin <= inicio ? "" : sinCercas.slice(inicio, fin + 1);
};

const NOMBRE_CIUDADANO_RESPALDO = "Ciudadana";

/** The character's name, without the description the case carries («Rosa Amaya, 58 años»). */
export const nombrePersona = (persona: string): string => {
  const [nombre = ""] = persona.split(/[,:]/u);
  const limpio = nombre.trim();
  return limpio.length > 0 ? limpio : NOMBRE_CIUDADANO_RESPALDO;
};

/** Common feminine names that do not end in «a». */
const NOMBRES_FEMENINOS = new Set([
  "carmen",
  "luz",
  "raquel",
  "isabel",
  "consuelo",
  "rocío",
  "pilar",
  "mercedes",
  "dolores",
  "beatriz",
  "inés",
  "ruth",
  "esther",
  "marisol",
  "soledad",
  "nohemí",
  "noemí",
  "socorro",
  "amparo",
  "rosario",
  "ingrid",
  "yazmín",
  "jazmín",
  "maribel",
  "flor",
  "abigail",
  "lucy",
  "nancy",
  "doris",
]);

/** The role `CharacterAvatar` from `@govtech/ui` expects to draw the character's face. */
export type RolPersonaje = "citizen-woman" | "citizen-man";

/**
 * «citizen-man» or «citizen-woman» from what the case says; when it says nothing, from the name
 * (Rosa → citizen-woman, Hernando → citizen-man). Without a name, feminine, as in the design board.
 */
export const rolPersona = (persona: string): RolPersonaje => {
  if (/\bciudadana\b/iu.test(persona)) return "citizen-woman";
  if (/\bciudadano\b/iu.test(persona)) return "citizen-man";
  const primero = (nombrePersona(persona).split(/\s+/u)[0] ?? "").toLowerCase();
  return primero.length === 0 || NOMBRES_FEMENINOS.has(primero) || primero.endsWith("a")
    ? "citizen-woman"
    : "citizen-man";
};

/** Labels of `MoodMeter` from `@govtech/ui`, from the calmest to the most upset. */
export type MoodCiudadano = "Muy molesta" | "Molesta" | "Más tranquila" | "Tranquila";

const MOOD_POR_EMOCION = {
  1: "Tranquila",
  2: "Más tranquila",
  3: "Molesta",
  4: "Muy molesta",
} satisfies { readonly [Emocion in EmocionCiudadano]: MoodCiudadano };

/** How the citizen feels, with the words `MoodMeter` shows. */
export const emocionAMood = (emocion: EmocionCiudadano): MoodCiudadano => MOOD_POR_EMOCION[emocion];
