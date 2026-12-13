import * as Schema from "effect/Schema";

/**
 * A phone number in E.164 form: `+`, country code and national number.
 * WhatsApp identifies a person by this number, so the contract fixes one shape.
 */
export const Telefono = Schema.String.pipe(Schema.check(Schema.isPattern(/^\+[1-9]\d{7,14}$/u)));

/** Whether a public servant accepted practice reminders by WhatsApp, and since when. */
export class PreferenciaAvisos extends Schema.Class<PreferenciaAvisos>("PreferenciaAvisos")({
  acepta: Schema.Boolean,
  actualizado: Schema.String,
}) {}

/**
 * The only reminder the product sends. It carries a link and nothing else: no score, no
 * feedback and no details of any conversation. Decoding drops any extra field.
 */
export class AvisoPractica extends Schema.Class<AvisoPractica>("AvisoPractica")({
  tipo: Schema.Literal("recordatorio_practica"),
  enlace: Schema.NonEmptyString,
}) {}

/** The public servant turns reminders on or off, with the number that receives them. */
export class CambioPreferencia extends Schema.Class<CambioPreferencia>("CambioPreferencia")({
  telefono: Telefono,
  acepta: Schema.Boolean,
}) {}

/** The stored state of one number, so the app can show it instead of guessing. */
export class EstadoAviso extends Schema.Class<EstadoAviso>("EstadoAviso")({
  telefono: Telefono,
  acepta: Schema.Boolean,
  actualizado: Schema.String,
}) {}

/** Asks the server to send the practice link to one number or business-scoped user ID. */
export class SolicitudAviso extends Schema.Class<SolicitudAviso>("SolicitudAviso")({
  telefono: Schema.optional(Telefono),
  bsuid: Schema.optional(Schema.NonEmptyString),
  enlace: Schema.NonEmptyString,
}) {}

/** The receipt of the reminder WhatsApp accepted. */
export class AvisoEnviado extends Schema.Class<AvisoEnviado>("AvisoEnviado")({
  id: Schema.String,
  destinatario: Schema.String,
}) {}

/**
 * The inbound message Kapso delivers for a WhatsApp number (`payload_version` v2).
 * The schema keeps only the fields the WhatsApp assistant needs; everything else is dropped.
 * A number that uses the new WhatsApp username model arrives with a BSUID and no phone.
 */
export class EventoMensajeRecibido extends Schema.Class<EventoMensajeRecibido>(
  "EventoMensajeRecibido",
)({
  message: Schema.Struct({
    id: Schema.String,
    type: Schema.String,
    text: Schema.optional(Schema.NullOr(Schema.Struct({ body: Schema.String }))),
    interactive: Schema.optional(
      Schema.NullOr(
        Schema.Struct({
          type: Schema.String,
          button_reply: Schema.optional(
            Schema.NullOr(Schema.Struct({ id: Schema.String, title: Schema.String })),
          ),
        }),
      ),
    ),
    kapso: Schema.optional(
      Schema.NullOr(
        Schema.Struct({
          content: Schema.optional(Schema.NullOr(Schema.String)),
          transcript: Schema.optional(
            Schema.NullOr(Schema.Struct({ text: Schema.optional(Schema.NullOr(Schema.String)) })),
          ),
          processing_status: Schema.optional(Schema.NullOr(Schema.String)),
        }),
      ),
    ),
  }),
  conversation: Schema.Struct({
    phone_number: Schema.optional(Schema.NullOr(Schema.String)),
    phone_number_id: Schema.String,
    business_scoped_user_id: Schema.optional(Schema.NullOr(Schema.String)),
    username: Schema.optional(Schema.NullOr(Schema.String)),
  }),
}) {}

export class TelefonoInvalido extends Schema.TaggedError<TelefonoInvalido>()(
  "TelefonoInvalido",
  { telefono: Schema.String },
  { httpApiStatus: 400 },
) {}

/** The number has no stored preference yet, so there is no state to show. */
export class PreferenciaNoEncontrada extends Schema.TaggedError<PreferenciaNoEncontrada>()(
  "PreferenciaNoEncontrada",
  { telefono: Telefono },
  { httpApiStatus: 404 },
) {}

/** Only the server may send reminders; the shared token did not match. */
export class AccesoDenegado extends Schema.TaggedError<AccesoDenegado>()(
  "AccesoDenegado",
  { motivo: Schema.String },
  { httpApiStatus: 401 },
) {}

/** Reminders need an explicit yes first: "permiso primero". */
export class AvisoSinPermiso extends Schema.TaggedError<AvisoSinPermiso>()(
  "AvisoSinPermiso",
  { destinatario: Schema.String },
  { httpApiStatus: 409 },
) {}

/** The request did not carry a phone number or a business-scoped user ID. */
export class DestinatarioInvalido extends Schema.TaggedError<DestinatarioInvalido>()(
  "DestinatarioInvalido",
  { motivo: Schema.String },
  { httpApiStatus: 400 },
) {}

/** The Kapso credentials or the reminder transport are not configured in this environment. */
export class AvisoNoConfigurado extends Schema.TaggedError<AvisoNoConfigurado>()(
  "AvisoNoConfigurado",
  { motivo: Schema.String },
  { httpApiStatus: 503 },
) {}

/** Kapso or Meta rejected the message; the original status travels for diagnosis. */
export class AvisoNoEnviado extends Schema.TaggedError<AvisoNoEnviado>()(
  "AvisoNoEnviado",
  { motivo: Schema.String },
  { httpApiStatus: 502 },
) {}

/** The webhook body did not come from Kapso, so it is dropped before parsing. */
export class FirmaInvalida extends Schema.TaggedError<FirmaInvalida>()(
  "FirmaInvalida",
  { motivo: Schema.String },
  { httpApiStatus: 401 },
) {}
