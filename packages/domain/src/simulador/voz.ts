import * as Schema from "effect/Schema";

/** Voice is only used to practice. Diagnosis and lessons have their own flows. */
export const PropositoVoz = Schema.Literals(["practica"]);
export type PropositoVoz = typeof PropositoVoz.Type;

/** Why voice is unavailable. It always has a chat alternative. */
export const VozMotivo = Schema.Literals([
  "sin_soporte",
  "permiso_negado",
  "sin_credencial",
  "sin_transcripcion",
  "error",
]);
export type VozMotivo = typeof VozMotivo.Type;

/** What the screen tells the person when voice cannot be used, always with the way out (chat). */
export const VOZ_MOTIVO_TEXTO = {
  sin_soporte: "Este navegador no permite la práctica por voz. Puedes continuar por chat.",
  permiso_negado: "No dimos permiso al micrófono. Puedes continuar por chat.",
  sin_credencial: "La voz no está disponible en este momento. Puedes continuar por chat.",
  sin_transcripcion: "No entendimos lo que dijiste. Intenta otra vez o escribe tu respuesta.",
  error: "Algo falló con la voz. Puedes continuar por chat.",
} satisfies { readonly [Motivo in VozMotivo]: string };

/** Query of `GET /api/simulador/voz/sesion`. */
export const ConsultaSesionVoz = Schema.Struct({
  proposito: Schema.optionalKey(PropositoVoz),
  refId: Schema.optionalKey(Schema.String),
});
export type ConsultaSesionVoz = typeof ConsultaSesionVoz.Type;

/**
 * A short-lived voice credential. Keys never reach the browser; `simulada` marks a fake credential
 * for the simulated mode, which never works against the provider.
 */
export const SesionVoz = Schema.Struct({
  proveedor: Schema.Literals(["elevenlabs", "simulada"]),
  token: Schema.NonEmptyString,
  expiraEn: Schema.String,
  vozId: Schema.NullOr(Schema.String),
  simulada: Schema.Boolean,
});
export type SesionVoz = typeof SesionVoz.Type;

/** Audio of one turn (PCM 16-bit mono 16 kHz in base64) for the second transcription pass. */
export const SolicitudTranscripcionVoz = Schema.Struct({
  audioBase64: Schema.NonEmptyString,
  refId: Schema.optionalKey(Schema.String),
  /** The character's last line: helps understand names and procedures. */
  ultimo: Schema.optionalKey(Schema.String),
  /** Live text of the turn: a hint for the second pass (it may have mistakes). */
  borrador: Schema.optionalKey(Schema.String),
});
export type SolicitudTranscripcionVoz = typeof SolicitudTranscripcionVoz.Type;

/** `texto` null = no second pass; the live transcript stays. */
export const RespuestaTranscripcionVoz = Schema.Struct({
  texto: Schema.NullOr(Schema.String),
});
export type RespuestaTranscripcionVoz = typeof RespuestaTranscripcionVoz.Type;
