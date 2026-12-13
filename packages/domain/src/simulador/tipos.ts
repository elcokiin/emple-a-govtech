import * as Schema from "effect/Schema";
import { CodigoContenido, Dificultad } from "../catalogo/contenido.ts";
import { Canal, CodigoTema } from "../catalogo/matriz.ts";

/**
 * Simulator contracts. A practice case is a published catalog case (`CuerpoCaso`) joined with the
 * data the screen needs (`Contenido` + `CuerpoProtocolo`), so the simulator never keeps its own
 * copy of a case.
 */

/** How the person practices: written chat or live voice. */
export const ModoPractica = Schema.Literals(["chat", "voz"]);
export type ModoPractica = typeof ModoPractica.Type;

/** Emotional intensity of the simulated citizen: 4 is the most upset, 1 the calmest. */
export const EmocionCiudadano = Schema.Literals([1, 2, 3, 4]);
export type EmocionCiudadano = typeof EmocionCiudadano.Type;

/** Who speaks: the public servant practicing, the simulated citizen, Sofía or the system. */
export const RolMensaje = Schema.Literals(["servidor", "ciudadano", "sofia", "sistema"]);
export type RolMensaje = typeof RolMensaje.Type;

/**
 * State of a practice attempt. The simulator closes an attempt when it asks for the AI proposal;
 * the human review that validates that proposal belongs to the review flow.
 */
export const EstadoIntento = Schema.Literals(["en_curso", "evaluado"]);
export type EstadoIntento = typeof EstadoIntento.Type;

/** One message of a practice conversation. `marcaTiempo` is `m:ss` inside the practice. */
export const MensajePractica = Schema.Struct({
  id: Schema.NonEmptyString,
  rol: RolMensaje,
  esIa: Schema.Boolean,
  texto: Schema.NonEmptyString,
  marcaTiempo: Schema.String,
  creadoEn: Schema.String,
  audioUrl: Schema.NullOr(Schema.String),
});
export type MensajePractica = typeof MensajePractica.Type;

/**
 * A practice case ready to run: the published catalog case plus its protocol. `pistas` is derived
 * from the protocol: what to do and which phrases to use.
 */
export const CasoSimulador = Schema.Struct({
  id: Schema.NonEmptyString,
  codigo: Schema.NonEmptyString,
  titulo: Schema.NonEmptyString,
  descripcion: Schema.NonEmptyString,
  tema: Schema.NonEmptyString,
  ciclo: Schema.Literals([1, 2, 3]),
  protocoloCodigo: Schema.NonEmptyString,
  situacion: Schema.NonEmptyString,
  accionEsperada: Schema.NonEmptyString,
  erroresComunes: Schema.Array(Schema.NonEmptyString),
  personaCiudadano: Schema.NonEmptyString,
  dificultad: Dificultad,
  canal: Canal,
  duracionMin: Schema.Int,
  fuenteRef: Schema.NonEmptyString,
  competencias: Schema.Array(Schema.NonEmptyString),
  pistas: Schema.Array(Schema.NonEmptyString),
  frasesEvitar: Schema.Array(Schema.NonEmptyString),
});
export type CasoSimulador = typeof CasoSimulador.Type;

/** Filters of `GET /api/simulador/casos`. Every filter is optional and they combine with AND. */
export const FiltroCasosSimulador = Schema.Struct({
  canal: Schema.optionalKey(Canal),
  dificultad: Schema.optionalKey(Dificultad),
  tema: Schema.optionalKey(CodigoTema),
  protocolo: Schema.optionalKey(CodigoContenido),
});
export type FiltroCasosSimulador = typeof FiltroCasosSimulador.Type;

/**
 * A practice closes at 60 messages. It is a guard against endless conversations, not a target: the
 * citizen usually ends the conversation far earlier.
 */
export const MAX_MENSAJES_PRACTICA = 60;
