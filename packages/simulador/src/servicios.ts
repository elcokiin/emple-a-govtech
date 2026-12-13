import type {
  AudioAjeno,
  AudioNoEncontrado,
  BanderaIa,
  CasoSimulador,
  EmocionCiudadano,
  EstadoIntento,
  EvaluacionIa,
  EvaluadorNoDisponible,
  IntentoCerrado,
  IntentoNoEncontrado,
  MensajePractica,
  ModoPractica,
  PropositoVoz,
  RespuestaTranscripcionVoz,
  SesionVoz,
  SolicitudTranscripcionVoz,
  VozNoDisponible,
} from "@govtech/domain/simulador";
import type { Resultado } from "@govtech/juez";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";

/**
 * What the simulated citizen answers: the text, how upset the person is and whether the person
 * considers the conversation finished.
 */
export interface RespuestaCiudadano {
  readonly texto: string;
  readonly emocion: EmocionCiudadano;
  readonly listo: boolean;
}

export interface EntradaCiudadano {
  readonly caso: CasoSimulador;
  readonly historial: ReadonlyArray<MensajePractica>;
}

export interface EntradaEvaluador {
  readonly caso: CasoSimulador;
  readonly transcripcion: ReadonlyArray<MensajePractica>;
}

/**
 * The evaluator either proposes an evaluation that already passed `validarEvaluacion`, or says why
 * it could not. An invalid proposal is never saved as a grade.
 */
export type ResultadoEvaluador =
  | { readonly estado: "valida"; readonly evaluacion: EvaluacionIa }
  | {
      readonly estado: "invalida";
      readonly banderas: ReadonlyArray<BanderaIa>;
      readonly motivos: ReadonlyArray<string>;
    };

/** A proposal that already passed `validarEvaluacion`. */
export const evaluacionValida = (evaluacion: EvaluacionIa): ResultadoEvaluador => ({
  estado: "valida",
  evaluacion,
});

/** A proposal that could not be trusted; the attempt keeps no grade. */
export const evaluacionInvalida = (motivos: ReadonlyArray<string>): ResultadoEvaluador => ({
  estado: "invalida",
  banderas: ["evaluacion_invalida"],
  motivos,
});

export interface AudioSintetizado {
  readonly audio: Uint8Array;
  readonly mimeType: string;
}

export interface EntradaSesionVoz {
  readonly usuarioId: string;
  readonly proposito: PropositoVoz;
  readonly refId?: string | undefined;
}

/** A practice attempt with its conversation and its AI proposal, always owned by one person. */
export interface IntentoGuardado {
  readonly id: string;
  readonly caso: CasoSimulador;
  readonly modo: ModoPractica;
  readonly estado: EstadoIntento;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
  readonly mensajes: ReadonlyArray<MensajePractica>;
  readonly evaluacion: EvaluacionIa | null;
  /** The highest intensity the citizen reached; the judge uses it to know if there was tension. */
  readonly emocionMaxima: EmocionCiudadano;
  /** What the servant sees (built by the judge). Null while the attempt is open. */
  readonly resultadoServidor: Resultado | null;
}

/** The simulated citizen of a practice. Never says it is an AI and never gives a grade. */
export class SimuladorCiudadano extends Context.Service<
  SimuladorCiudadano,
  {
    readonly abrir: (
      caso: CasoSimulador,
    ) => Effect.Effect<RespuestaCiudadano, EvaluadorNoDisponible>;
    readonly responder: (
      entrada: EntradaCiudadano,
    ) => Effect.Effect<RespuestaCiudadano, EvaluadorNoDisponible>;
  }
>()("@govtech/simulador/SimuladorCiudadano") {}

/** Proposes the rubric evaluation of one attempt, validated before it leaves the service. */
export class EvaluadorPractica extends Context.Service<
  EvaluadorPractica,
  {
    readonly evaluar: (
      entrada: EntradaEvaluador,
    ) => Effect.Effect<ResultadoEvaluador, EvaluadorNoDisponible>;
  }
>()("@govtech/simulador/EvaluadorPractica") {}

/** Short-lived voice credentials and text-to-speech. Keys never leave the server. */
export class ProveedorVoz extends Context.Service<
  ProveedorVoz,
  {
    readonly emitirSesion: (entrada: EntradaSesionVoz) => Effect.Effect<SesionVoz, VozNoDisponible>;
    readonly sintetizar: (entrada: {
      readonly texto: string;
    }) => Effect.Effect<AudioSintetizado | null>;
  }
>()("@govtech/simulador/ProveedorVoz") {}

/** Second transcription pass of a spoken turn. `texto` null keeps the live transcript. */
export class TranscriptorVoz extends Context.Service<
  TranscriptorVoz,
  {
    readonly transcribir: (
      entrada: SolicitudTranscripcionVoz,
    ) => Effect.Effect<RespuestaTranscripcionVoz>;
  }
>()("@govtech/simulador/TranscriptorVoz") {}

/**
 * Ephemeral audio of a spoken turn: in memory only, owned by one person and expired after a few
 * minutes. The conversation text is what counts; the audio is an extra that is never persisted.
 */
export class CacheAudio extends Context.Service<
  CacheAudio,
  {
    readonly guardar: (
      usuarioId: string,
      audio: Uint8Array,
      mimeType: string,
    ) => Effect.Effect<string | null>;
    readonly obtener: (
      id: string,
      usuarioId: string,
    ) => Effect.Effect<AudioSintetizado, AudioNoEncontrado | AudioAjeno>;
  }
>()("@govtech/simulador/CacheAudio") {}

/**
 * Practice attempts, private per person. Asking for someone else's attempt is
 * `IntentoNoEncontrado`, exactly like asking for one that does not exist.
 */
export class RepositorioIntentos extends Context.Service<
  RepositorioIntentos,
  {
    readonly crear: (usuarioId: string, intento: IntentoGuardado) => Effect.Effect<void>;
    readonly obtener: (
      usuarioId: string,
      id: string,
    ) => Effect.Effect<IntentoGuardado, IntentoNoEncontrado>;
    readonly listar: (usuarioId: string) => Effect.Effect<ReadonlyArray<IntentoGuardado>>;
    readonly agregarMensajes: (
      usuarioId: string,
      id: string,
      mensajes: ReadonlyArray<MensajePractica>,
      emocion: EmocionCiudadano,
    ) => Effect.Effect<IntentoGuardado, IntentoNoEncontrado | IntentoCerrado>;
    /**
     * Saves the validated proposal (or its absence) and the result the servant sees, and closes
     * the attempt.
     */
    readonly guardarEvaluacion: (
      usuarioId: string,
      id: string,
      evaluacion: EvaluacionIa | null,
      resultadoServidor: Resultado | null,
    ) => Effect.Effect<IntentoGuardado, IntentoNoEncontrado>;
  }
>()("@govtech/simulador/RepositorioIntentos") {}
