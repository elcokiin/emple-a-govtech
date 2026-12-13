import { NO_NOTA_CIUDADANO, pareceNota, sinMencionIa } from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { emocionAjustada, guionParaCaso } from "./guiones.ts";
import type { GuionCaso } from "./guiones.ts";
import { SimuladorCiudadano } from "./servicios.ts";
import type { EntradaCiudadano, RespuestaCiudadano } from "./servicios.ts";

/*
 * Deterministic citizen: follows the script of the case line by line. It reacts to how it is
 * treated — respect and clear explanations calm it down, coldness or «cálmese» upset it — and it
 * never says it is an AI or gives a grade. That is the offline fallback and the test double.
 */

const EMPATIA =
  /\b(entiendo|comprendo|lamento|siento|disculpe|tiene raz[oó]n|con gusto|claro que s[ií]|le ayudo|vamos a resolver|me imagino)\b/iu;

const CLARIDAD =
  /\b(primero|luego|despu[eé]s|paso|segundo|por [uú]ltimo|le explico|en resumen|significa)\b/iu;

/** Phrases the Manual asks to avoid: they escalate the conversation. */
const FRIA =
  /\b(c[aá]lmese|no es aqu[ií]|no me compete|esp[eé]rese|no puedo|siguiente ventanilla|le toca)\b/iu;

const reaccionar = (
  textoDelServidor: string | undefined,
  emocion: RespuestaCiudadano["emocion"],
): RespuestaCiudadano["emocion"] => {
  if (textoDelServidor === undefined) return emocion;
  if (FRIA.test(textoDelServidor)) return emocionAjustada(emocion + 1);
  if (EMPATIA.test(textoDelServidor) || CLARIDAD.test(textoDelServidor)) {
    return emocionAjustada(emocion - 1);
  }
  return emocion;
};

const asegurarPersonaje = (texto: string, respaldo: string): string =>
  pareceNota(texto) ? NO_NOTA_CIUDADANO : sinMencionIa(texto, respaldo);

const ultimoDelServidor = (entrada: EntradaCiudadano): string | undefined =>
  entrada.historial.filter((mensaje) => mensaje.rol === "servidor").at(-1)?.texto;

const respuesta = (
  texto: string,
  emocion: RespuestaCiudadano["emocion"],
  listo: boolean,
): RespuestaCiudadano => ({ texto, emocion, listo });

const abrir = (guion: GuionCaso): RespuestaCiudadano => {
  const [primera] = guion.lineas;
  return respuesta(asegurarPersonaje(primera.texto, guion.cierre), primera.emocion, false);
};

const responder = (entrada: EntradaCiudadano): RespuestaCiudadano => {
  const guion = guionParaCaso(entrada.caso);
  const dichas = entrada.historial.filter((mensaje) => mensaje.rol === "ciudadano").length;
  const siguiente = guion.lineas[dichas];
  if (siguiente === undefined) {
    return respuesta(asegurarPersonaje(guion.cierre, guion.cierre), 1, true);
  }
  return respuesta(
    asegurarPersonaje(siguiente.texto, guion.cierre),
    reaccionar(ultimoDelServidor(entrada), siguiente.emocion),
    false,
  );
};

/** The scripted opening, used when the real citizen cannot answer. */
export const aperturaConGuion = (caso: EntradaCiudadano["caso"]): RespuestaCiudadano =>
  abrir(guionParaCaso(caso));

/** The scripted next line, used when the real citizen cannot answer. */
export const respuestaConGuion = (entrada: EntradaCiudadano): RespuestaCiudadano =>
  responder(entrada);

/** Offline, deterministic citizen. */
export const MockCiudadanoLive = Layer.succeed(SimuladorCiudadano, {
  abrir: (caso) => Effect.succeed(abrir(guionParaCaso(caso))),
  responder: (entrada) => Effect.succeed(responder(entrada)),
});
