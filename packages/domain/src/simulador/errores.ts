import * as Schema from "effect/Schema";
import { EstadoIntento } from "./tipos.ts";

/** The practice case does not exist or is not published. */
export class CasoSimuladorNoEncontrado extends Schema.TaggedError<CasoSimuladorNoEncontrado>()(
  "CasoSimuladorNoEncontrado",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The attempt does not exist or belongs to someone else. */
export class IntentoNoEncontrado extends Schema.TaggedError<IntentoNoEncontrado>()(
  "IntentoNoEncontrado",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The attempt already closed: it can be read, not continued. */
export class IntentoCerrado extends Schema.TaggedError<IntentoCerrado>()(
  "IntentoCerrado",
  { id: Schema.String, estado: EstadoIntento },
  { httpApiStatus: 409 },
) {}

/** There is nothing to evaluate: the person has not said anything yet. */
export class PracticaVacia extends Schema.TaggedError<PracticaVacia>()(
  "PracticaVacia",
  { id: Schema.String },
  { httpApiStatus: 400 },
) {}

/** The practice reached `MAX_MENSAJES_PRACTICA`; the person should close and get feedback. */
export class PracticaLlena extends Schema.TaggedError<PracticaLlena>()(
  "PracticaLlena",
  { id: Schema.String },
  { httpApiStatus: 409 },
) {}

/** The evaluator did not answer. The attempt stays open and can be evaluated again. */
export class EvaluadorNoDisponible extends Schema.TaggedError<EvaluadorNoDisponible>()(
  "EvaluadorNoDisponible",
  { intentoId: Schema.String },
  { httpApiStatus: 503 },
) {}

/** Voice is not available (unsupported browser, denied microphone, missing credential). */
export class VozNoDisponible extends Schema.TaggedError<VozNoDisponible>()(
  "VozNoDisponible",
  { motivo: Schema.String },
  { httpApiStatus: 503 },
) {}

/** The audio of a spoken turn expired or was removed. */
export class AudioNoEncontrado extends Schema.TaggedError<AudioNoEncontrado>()(
  "AudioNoEncontrado",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The audio belongs to another person's attempt. */
export class AudioAjeno extends Schema.TaggedError<AudioAjeno>()(
  "AudioAjeno",
  { id: Schema.String },
  { httpApiStatus: 403 },
) {}
