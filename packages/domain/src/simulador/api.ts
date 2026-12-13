import { Resultado } from "@govtech/juez";
import * as HttpApi from "effect/http-api/HttpApi";
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint";
import * as HttpApiGroup from "effect/http-api/HttpApiGroup";
import * as Schema from "effect/Schema";
import { SIMULADOR_PREFIX } from "../routes.ts";
import {
  CasoSimuladorNoEncontrado,
  EvaluadorNoDisponible,
  IntentoCerrado,
  IntentoNoEncontrado,
  PracticaLlena,
  PracticaVacia,
  VozNoDisponible,
} from "./errores.ts";
import { BanderaIa, EvaluacionIa } from "./evaluacion.ts";
import {
  CasoSimulador,
  EmocionCiudadano,
  EstadoIntento,
  FiltroCasosSimulador,
  MensajePractica,
  ModoPractica,
} from "./tipos.ts";
import {
  ConsultaSesionVoz,
  RespuestaTranscripcionVoz,
  SesionVoz,
  SolicitudTranscripcionVoz,
} from "./voz.ts";

const Conteo = Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));
const Puntaje = Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 100 })));

/**
 * Test user of the simulator, until the real login exists. The header is optional: without it the
 * attempt belongs to the anonymous local session.
 */
const identidad = { "x-usuario-prueba": Schema.optionalKey(Schema.String) };

/** An attempt without its conversation: the record the list and the detail share. */
export const IntentoPractica = Schema.Struct({
  id: Schema.NonEmptyString,
  casoId: Schema.NonEmptyString,
  casoTitulo: Schema.NonEmptyString,
  modo: ModoPractica,
  estado: EstadoIntento,
  creadoEn: Schema.String,
  actualizadoEn: Schema.String,
});
export type IntentoPractica = typeof IntentoPractica.Type;

/** One row of `GET /api/simulador/practicas`: enough for the list, without the messages. */
export const ResumenIntento = Schema.Struct({
  ...IntentoPractica.fields,
  totalMensajes: Conteo,
  /** Total of the AI proposal, null while the attempt is open. */
  total: Schema.NullOr(Puntaje),
});
export type ResumenIntento = typeof ResumenIntento.Type;

/** `POST /api/simulador/practicas/iniciar`. Default mode is chat. */
export const SolicitudIniciarPractica = Schema.Struct({
  casoId: Schema.NonEmptyString,
  modo: Schema.optionalKey(ModoPractica),
});
export type SolicitudIniciarPractica = typeof SolicitudIniciarPractica.Type;

export const RespuestaIniciarPractica = Schema.Struct({
  intento: IntentoPractica,
  caso: CasoSimulador,
  /** First message of the simulated citizen. */
  mensajes: Schema.Array(MensajePractica),
});
export type RespuestaIniciarPractica = typeof RespuestaIniciarPractica.Type;

/** What the servant sends in a turn: written text or the transcript of their voice. */
export const SolicitudTurnoPractica = Schema.Struct({
  texto: Schema.NonEmptyString,
  modo: Schema.optionalKey(ModoPractica),
});
export type SolicitudTurnoPractica = typeof SolicitudTurnoPractica.Type;

export const RespuestaTurnoPractica = Schema.Struct({
  mensajes: Schema.Array(MensajePractica),
  emocion: EmocionCiudadano,
  /** The citizen ended the conversation: the screen offers to finish and get feedback. */
  listo: Schema.Boolean,
});
export type RespuestaTurnoPractica = typeof RespuestaTurnoPractica.Type;

/**
 * The AI proposal, never a final grade: `evaluacion` is null when the evaluator did not produce a
 * valid JSON, and `banderas` then carries `evaluacion_invalida`.
 */
export const RespuestaTerminarPractica = Schema.Struct({
  intento: IntentoPractica,
  evaluacion: Schema.NullOr(EvaluacionIa),
  banderas: Schema.Array(BanderaIa),
  /**
   * What the servant sees: one strength, up to two improvements and the next actions, built from
   * the judge. Null only for a client or record that predates the judge. The numeric `evaluacion`
   * stays for the mentor and is not shown to the servant.
   */
  resultadoServidor: Schema.NullOr(Resultado),
});
export type RespuestaTerminarPractica = typeof RespuestaTerminarPractica.Type;

/** `GET /api/simulador/practicas/:id`: the attempt with its case, conversation and proposal. */
export const RespuestaDetalleIntento = Schema.Struct({
  intento: IntentoPractica,
  caso: CasoSimulador,
  mensajes: Schema.Array(MensajePractica),
  evaluacion: Schema.NullOr(EvaluacionIa),
  /** See `RespuestaTerminarPractica.resultadoServidor`; null while the attempt is open. */
  resultadoServidor: Schema.NullOr(Resultado),
});
export type RespuestaDetalleIntento = typeof RespuestaDetalleIntento.Type;

/**
 * Practice attempts (scope §5.2). A case comes from the published catalog; an attempt belongs to the
 * person who started it. `turno` grows the conversation and `terminar` asks for the AI proposal.
 */
export class SimuladorPracticaGroup extends HttpApiGroup.make("SimuladorPractica")
  .add(
    HttpApiEndpoint.get("casos", "/casos", {
      query: FiltroCasosSimulador.fields,
      success: Schema.Array(CasoSimulador),
    }),
  )
  .add(
    HttpApiEndpoint.get("listarIntentos", "/practicas", {
      headers: identidad,
      success: Schema.Array(ResumenIntento),
    }),
  )
  .add(
    HttpApiEndpoint.post("iniciar", "/practicas/iniciar", {
      headers: identidad,
      payload: SolicitudIniciarPractica,
      success: RespuestaIniciarPractica,
      error: CasoSimuladorNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("obtenerIntento", "/practicas/:id", {
      headers: identidad,
      params: { id: Schema.NonEmptyString },
      success: RespuestaDetalleIntento,
      error: [IntentoNoEncontrado, CasoSimuladorNoEncontrado],
    }),
  )
  .add(
    HttpApiEndpoint.post("turno", "/practicas/:id/turno", {
      headers: identidad,
      params: { id: Schema.NonEmptyString },
      payload: SolicitudTurnoPractica,
      success: RespuestaTurnoPractica,
      error: [IntentoNoEncontrado, CasoSimuladorNoEncontrado, IntentoCerrado, PracticaLlena],
    }),
  )
  .add(
    HttpApiEndpoint.post("terminar", "/practicas/:id/terminar", {
      headers: identidad,
      params: { id: Schema.NonEmptyString },
      success: RespuestaTerminarPractica,
      error: [
        IntentoNoEncontrado,
        CasoSimuladorNoEncontrado,
        IntentoCerrado,
        PracticaVacia,
        EvaluadorNoDisponible,
      ],
    }),
  )
  .prefix(SIMULADOR_PREFIX) {}

/**
 * Voice for the practice: a short-lived credential and the second transcription pass. Both have a
 * chat alternative, so the practice never depends on the microphone.
 */
export class SimuladorVozGroup extends HttpApiGroup.make("SimuladorVoz")
  .add(
    HttpApiEndpoint.get("sesionVoz", "/voz/sesion", {
      headers: identidad,
      query: ConsultaSesionVoz.fields,
      success: SesionVoz,
      error: VozNoDisponible,
    }),
  )
  .add(
    HttpApiEndpoint.post("transcribirVoz", "/voz/transcribir", {
      headers: identidad,
      payload: SolicitudTranscripcionVoz,
      success: RespuestaTranscripcionVoz,
    }),
  )
  .prefix(SIMULADOR_PREFIX) {}

/**
 * The simulator API. It is separate from `GovtechApi` and from `CatalogoApi` because it needs the
 * conversation store and the evaluator.
 */
export class SimuladorApi extends HttpApi.make("SimuladorApi")
  .add(SimuladorPracticaGroup)
  .add(SimuladorVozGroup) {}
