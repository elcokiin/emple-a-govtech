import * as Schema from "effect/Schema";

/** A question a public servant writes to the assistant. */
export class PreguntaAsistente extends Schema.Class<PreguntaAsistente>("PreguntaAsistente")({
  mensaje: Schema.NonEmptyString,
}) {}

/**
 * The answer the model returned. `modelo` is the deployment name, so the app can tell
 * which one produced the text while models are being compared.
 */
export class RespuestaAsistente extends Schema.Class<RespuestaAsistente>("RespuestaAsistente")({
  respuesta: Schema.String,
  modelo: Schema.String,
}) {}

/** The server has no endpoint or key for the model, so it cannot answer. */
export class AsistenteNoConfigurado extends Schema.TaggedError<AsistenteNoConfigurado>()(
  "AsistenteNoConfigurado",
  { motivo: Schema.String },
  { httpApiStatus: 503 },
) {}

/** The model endpoint failed, timed out, or answered with a body we cannot read. */
export class AsistenteNoRespondio extends Schema.TaggedError<AsistenteNoRespondio>()(
  "AsistenteNoRespondio",
  { motivo: Schema.String },
  { httpApiStatus: 502 },
) {}
