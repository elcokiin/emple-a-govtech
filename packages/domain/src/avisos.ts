import * as Schema from "effect/Schema";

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
