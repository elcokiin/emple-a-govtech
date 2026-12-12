import * as Schema from "effect/Schema";

/**
 * What the panel receives after a real attention transcribed on the desk PC. It holds a
 * pseudonym and two facts, never the transcript, names or the citizen's data. Decoding drops any
 * extra field, so a transcript cannot reach the panel by mistake.
 */
export class EventoAtencion extends Schema.Class<EventoAtencion>("EventoAtencion")({
  seudonimo: Schema.NonEmptyString,
  ocurrio: Schema.String,
  cerroConSiguientePaso: Schema.Boolean,
  duracionSegundos: Schema.Number,
}) {}
