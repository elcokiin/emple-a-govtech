import * as Schema from "effect/Schema";
import { Telefono } from "./avisos.ts";
import { MINIMO_PARA_TOTALES, Sensacion } from "./catalogo/catarsis.ts";

/** Minimum authorized entries required before showing aggregated sentiment breakdowns. */
export const MINIMO_PARA_SENTIMIENTOS = MINIMO_PARA_TOTALES;

/** Maximum lifetime (hours) for an unanswered pending voice catharsis before auto-purge. */
export const TTL_PENDIENTE_CATARSIS_HORAS = 24;
export const TTL_PENDIENTE_CATARSIS_MS = TTL_PENDIENTE_CATARSIS_HORAS * 60 * 60 * 1000;

/** Explicit opt-in consent state for using a voice catharsis in sentiment and satisfaction analytics. */
export const EstadoConsentimientoCatarsis = Schema.Literals([
  "pendiente",
  "autorizado",
  "rechazado",
]);
export type EstadoConsentimientoCatarsis = typeof EstadoConsentimientoCatarsis.Type;

/** Overall emotional polarity classified by Jev (or the local fallback). */
export const SentimientoCatarsis = Schema.Literals(["positivo", "neutro", "negativo"]);
export type SentimientoCatarsis = typeof SentimientoCatarsis.Type;

/** Perceived satisfaction level derived from the consented catharsis transcript. */
export const NivelSatisfaccionCatarsis = Schema.Literals(["alta", "media", "baja"]);
export type NivelSatisfaccionCatarsis = typeof NivelSatisfaccionCatarsis.Type;

/** Origin of the sentiment classification (`jev` via TypeSafe AI or deterministic Spanish fallback). */
export const OrigenAnalisisSentimiento = Schema.Literals(["jev", "respaldo"]);
export type OrigenAnalisisSentimiento = typeof OrigenAnalisisSentimiento.Type;

/** Whether a WhatsApp voice transcript is emotional catharsis or a normal operational query. */
export const TipoAudioWhatsapp = Schema.Literals(["catarsis", "consulta"]);
export type TipoAudioWhatsapp = typeof TipoAudioWhatsapp.Type;

/** Channel of an inbound WhatsApp interaction stored (PII-redacted) for aggregated indicators. */
export const CanalInteraccionWhatsapp = Schema.Literals(["audio", "texto"]);
export type CanalInteraccionWhatsapp = typeof CanalInteraccionWhatsapp.Type;

/**
 * Intent classification produced by TypeSafe Jev (or local fallback) for an inbound WhatsApp
 * voice transcript before routing it to Catarsis vs the general AI assistant.
 */
export class ClasificacionAudioWhatsapp extends Schema.Class<ClasificacionAudioWhatsapp>(
  "ClasificacionAudioWhatsapp",
)({
  tipo: TipoAudioWhatsapp,
  confianza: Schema.Number,
  origen: OrigenAnalisisSentimiento,
  modelo: Schema.optional(Schema.String),
}) {}

/**
 * Sentiment and satisfaction classification produced from a PII-redacted voice catharsis
 * transcript ONLY after the public servant explicitly consents.
 */
export class AnalisisSentimientoCatarsis extends Schema.Class<AnalisisSentimientoCatarsis>(
  "AnalisisSentimientoCatarsis",
)({
  sentimiento: SentimientoCatarsis,
  sensacion: Sensacion,
  satisfaccion: NivelSatisfaccionCatarsis,
  puntajeSatisfaccion: Schema.Int,
  confianza: Schema.Number,
  requiereApoyo: Schema.Boolean,
  origen: OrigenAnalisisSentimiento,
  modelo: Schema.optional(Schema.String),
}) {}

/**
 * A voice catharsis transcript received over WhatsApp (never the raw audio). Personal data is
 * hidden before storage; `analisis` stays `null` until the public servant explicitly consents.
 */
export class RegistroCatarsis extends Schema.Class<RegistroCatarsis>("RegistroCatarsis")({
  id: Schema.String,
  mensajeWhatsappId: Schema.optional(Schema.String),
  identidadWhatsapp: Schema.String,
  telefono: Schema.optional(Telefono),
  cuidadorId: Schema.NullOr(Schema.String),
  entidadCodigo: Schema.NullOr(Schema.String),
  transcripcion: Schema.String,
  datosOcultos: Schema.Int,
  estadoConsentimiento: EstadoConsentimientoCatarsis,
  analisis: Schema.NullOr(AnalisisSentimientoCatarsis),
  recibidoEn: Schema.String,
  consentidoEn: Schema.NullOr(Schema.String),
  esDemo: Schema.optional(Schema.Boolean),
}) {}

/** One voice catharsis entry shown strictly to the public servant who sent it. */
export class CatarsisMia extends Schema.Class<CatarsisMia>("CatarsisMia")({
  id: Schema.String,
  transcripcion: Schema.String,
  estadoConsentimiento: EstadoConsentimientoCatarsis,
  analisis: Schema.NullOr(AnalisisSentimientoCatarsis),
  recibidoEn: Schema.String,
  consentidoEn: Schema.NullOr(Schema.String),
}) {}

/** Result of deleting one private voice catharsis entry. */
export class CatarsisBorrada extends Schema.Class<CatarsisBorrada>("CatarsisBorrada")({
  borrada: Schema.Boolean,
}) {}

/** Link between a platform user (`servidor`) and their normalized WhatsApp E.164 phone number. */
export class VinculoTelefonoUsuario extends Schema.Class<VinculoTelefonoUsuario>(
  "VinculoTelefonoUsuario",
)({
  usuarioId: Schema.String,
  telefono: Telefono,
  actualizadoEn: Schema.String,
}) {}

/** Assigns or clears the WhatsApp phone number linked to a user. */
export class AsignacionTelefono extends Schema.Class<AsignacionTelefono>("AsignacionTelefono")({
  telefono: Schema.NullOr(Telefono),
}) {}

/** Aggregated sentiment count for one polarity bucket. */
export const ConteoSentimiento = Schema.Struct({
  sentimiento: SentimientoCatarsis,
  cantidad: Schema.Int,
});

/** Aggregated feeling count aligned with Catarsis (`bien`, `regular`, `cargado`, `necesito_hablar`). */
export const ConteoSensacion = Schema.Struct({
  sensacion: Sensacion,
  cantidad: Schema.Int,
});

/** Aggregated satisfaction count (`alta`, `media`, `baja`). */
export const ConteoSatisfaccion = Schema.Struct({
  nivel: NivelSatisfaccionCatarsis,
  cantidad: Schema.Int,
});

/**
 * Aggregated sentiment totals for one district entity (used to relate consented catharses to the
 * entity's supervisor/leader without ever revealing individual transcripts or identities).
 */
export class ResumenSentimientosEntidad extends Schema.Class<ResumenSentimientosEntidad>(
  "ResumenSentimientosEntidad",
)({
  entidadCodigo: Schema.String,
  entidadNombre: Schema.String,
  totalAutorizadas: Schema.Int,
  visible: Schema.Boolean,
  sentimientos: Schema.NullOr(Schema.Array(ConteoSentimiento)),
  satisfaccionPromedio: Schema.NullOr(Schema.Int),
}) {}

/**
 * Aggregated sentiment and satisfaction summary from consented voice catharses for trainers and
 * administrators. Never includes raw transcripts, phone numbers, or individual user IDs (rule 1).
 */
export class ResumenSentimientosCatarsis extends Schema.Class<ResumenSentimientosCatarsis>(
  "ResumenSentimientosCatarsis",
)({
  totalRecibidas: Schema.Int,
  totalAutorizadas: Schema.Int,
  totalPendientes: Schema.Int,
  totalRechazadas: Schema.Int,
  totalVinculadasServidor: Schema.Int,
  minimoParaTotales: Schema.Int,
  sentimientos: Schema.NullOr(Schema.Array(ConteoSentimiento)),
  sensaciones: Schema.NullOr(Schema.Array(ConteoSensacion)),
  satisfaccion: Schema.NullOr(Schema.Array(ConteoSatisfaccion)),
  satisfaccionPromedio: Schema.NullOr(Schema.Int),
  requierenApoyo: Schema.NullOr(Schema.Int),
  porEntidad: Schema.Array(ResumenSentimientosEntidad),
  incluyeDatosDemo: Schema.Boolean,
}) {}

/** Conflict raised when a self-service user tries to claim a WhatsApp phone already linked to another account. */
export class TelefonoYaVinculado extends Schema.TaggedError<TelefonoYaVinculado>()(
  "TelefonoYaVinculado",
  { motivo: Schema.String },
  { httpApiStatus: 409 },
) {}

interface CamposRegistroCatarsisInterno {
  id: string;
  mensajeWhatsappId?: string;
  identidadWhatsapp: string;
  telefono?: string;
  cuidadorId: string | null;
  entidadCodigo: string | null;
  transcripcion: string;
  datosOcultos: number;
  estadoConsentimiento: EstadoConsentimientoCatarsis;
  analisis: AnalisisSentimientoCatarsis | null;
  recibidoEn: string;
  consentidoEn: string | null;
  esDemo?: boolean;
}

/** Input accepted by `construirRegistroCatarsis` under `exactOptionalPropertyTypes`. */
export interface EntradaConstruirRegistroCatarsis {
  readonly id: string;
  readonly mensajeWhatsappId?: string | null | undefined;
  readonly identidadWhatsapp: string;
  readonly telefono?: string | null | undefined;
  readonly cuidadorId: string | null;
  readonly entidadCodigo: string | null;
  readonly transcripcion: string;
  readonly datosOcultos: number;
  readonly estadoConsentimiento: EstadoConsentimientoCatarsis;
  readonly analisis: AnalisisSentimientoCatarsis | null;
  readonly recibidoEn: string;
  readonly consentidoEn: string | null;
  readonly esDemo?: boolean | undefined;
}

/** Constructs a `RegistroCatarsis` while omitting absent optional keys cleanly under `exactOptionalPropertyTypes`. */
export function construirRegistroCatarsis(
  campos: EntradaConstruirRegistroCatarsis,
): RegistroCatarsis {
  const datos: CamposRegistroCatarsisInterno = {
    id: campos.id,
    identidadWhatsapp: campos.identidadWhatsapp,
    cuidadorId: campos.cuidadorId,
    entidadCodigo: campos.entidadCodigo,
    transcripcion: campos.transcripcion,
    datosOcultos: Math.round(campos.datosOcultos),
    estadoConsentimiento: campos.estadoConsentimiento,
    analisis: campos.analisis,
    recibidoEn: campos.recibidoEn,
    consentidoEn: campos.consentidoEn,
  };
  if (campos.mensajeWhatsappId !== undefined && campos.mensajeWhatsappId !== null) {
    datos.mensajeWhatsappId = campos.mensajeWhatsappId;
  }
  if (campos.telefono !== undefined && campos.telefono !== null) {
    datos.telefono = campos.telefono;
  }
  if (campos.esDemo === true) {
    datos.esDemo = true;
  }
  return new RegistroCatarsis(datos);
}
