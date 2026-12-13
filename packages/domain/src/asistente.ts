import * as Schema from "effect/Schema";

const Conteo = Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));

/** A question a public servant writes to the assistant. */
export class PreguntaAsistente extends Schema.Class<PreguntaAsistente>("PreguntaAsistente")({
  mensaje: Schema.NonEmptyString,
}) {}

/** Web views available to the `servidor` role that the Jev router can target. */
export const RutaServidor = Schema.Literals([
  "practicar",
  "cuentame",
  "temas",
  "ruta",
  "sesiones",
  "insignias",
  "historial",
  "avisos",
  "ninguna",
]);
export type RutaServidor = typeof RutaServidor.Type;

/** High-level data source categories the assistant may need to answer a prompt. */
export const FuenteDatosRequerida = Schema.Literals(["catalogo", "datos_oficiales", "web"]);
export type FuenteDatosRequerida = typeof FuenteDatosRequerida.Type;

/** Whether the routing decision came from TypeSafe Jev or the local fallback classifier. */
export const OrigenEnrutador = Schema.Literals(["jev", "respaldo"]);
export type OrigenEnrutador = typeof OrigenEnrutador.Type;

/** Structured routing decision produced before invoking the generative language model. */
export class DecisionEnrutamiento extends Schema.Class<DecisionEnrutamiento>(
  "DecisionEnrutamiento",
)({
  ruta: RutaServidor,
  confianzaRuta: Schema.Finite,
  fuentesRequeridas: Schema.Array(FuenteDatosRequerida),
  probabilidadCatalogo: Schema.Finite,
  probabilidadDatosOficiales: Schema.Finite,
  probabilidadWeb: Schema.Finite,
  enviarSeguimiento: Schema.Boolean,
  origen: OrigenEnrutador,
  modelo: Schema.optional(Schema.String),
}) {}

/**
 * The answer the model returned. `modelo` is the deployment name, so the app can tell
 * which one produced the text while models are being compared. When the Jev router identifies
 * an actionable `servidor` screen (e.g. simulator or Cuéntame), `mensajeSeguimiento` holds the
 * second message sent in WhatsApp and `enrutamiento` captures the routing decision.
 */
export class RespuestaAsistente extends Schema.Class<RespuestaAsistente>("RespuestaAsistente")({
  respuesta: Schema.String,
  modelo: Schema.String,
  mensajeSeguimiento: Schema.optional(Schema.String),
  enrutamiento: Schema.optional(DecisionEnrutamiento),
}) {}

/** Aggregated usage of one MCP tool (no user identity, no query parameters). */
export class ResumenHerramientaConsultada extends Schema.Class<ResumenHerramientaConsultada>(
  "ResumenHerramientaConsultada",
)({
  herramienta: Schema.NonEmptyString,
  total: Conteo,
  exitosas: Conteo,
  fallidas: Conteo,
}) {}

/** Aggregated usage of one official database/source queried by the assistant. */
export class ResumenFuenteConsultada extends Schema.Class<ResumenFuenteConsultada>(
  "ResumenFuenteConsultada",
)({
  fuente: Schema.NonEmptyString,
  servidor: Schema.NonEmptyString,
  total: Conteo,
  exitosas: Conteo,
  fallidas: Conteo,
  duracionPromedioMs: Conteo,
  ultimaConsulta: Schema.String,
  herramientas: Schema.Array(ResumenHerramientaConsultada),
}) {}

/** Mode used to expose Croma's catalog to the language model. */
export const ModoCroma = Schema.Literals(["code-mode", "desactivado"]);
export type ModoCroma = typeof ModoCroma.Type;

/**
 * Aggregated query telemetry across official databases (e.g. Croma sources) for administrative
 * charts. Contains counts only; never stores citizen data, user identifiers or tool arguments.
 */
export class EstadisticasFuentesAsistente extends Schema.Class<EstadisticasFuentesAsistente>(
  "EstadisticasFuentesAsistente",
)({
  cromaConectado: Schema.Boolean,
  modoCroma: ModoCroma,
  totalConsultas: Conteo,
  totalExitosas: Conteo,
  totalFallidas: Conteo,
  fuentes: Schema.Array(ResumenFuenteConsultada),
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
