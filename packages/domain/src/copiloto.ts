import * as Schema from "effect/Schema";

/** What the servant is living right now. Picked from a short list; no free text is required. */
export const SituacionCopiloto = Schema.Literals([
  "persona-molesta",
  "no-se-el-tramite",
  "agresion",
  "persona-en-crisis",
  "me-siento-sobrepasado",
]);
export type SituacionCopiloto = typeof SituacionCopiloto.Type;

export const SITUACIONES_COPILOTO: ReadonlyArray<SituacionCopiloto> = [
  "persona-molesta",
  "no-se-el-tramite",
  "agresion",
  "persona-en-crisis",
  "me-siento-sobrepasado",
];

/** Max length of the optional free text. It is never stored and never sent to a model. */
export const MAX_DESCRIPCION_COPILOTO = 500;

export class SolicitudCopiloto extends Schema.Class<SolicitudCopiloto>("SolicitudCopiloto")({
  situacion: SituacionCopiloto,
  /** Optional words of the servant. Used only to pick a more specific situation by keywords. */
  descripcion: Schema.optional(Schema.String.check(Schema.isMaxLength(MAX_DESCRIPCION_COPILOTO))),
}) {}

/** Where a step comes from: a protocol of the Manual with its page. */
export class FuenteCopiloto extends Schema.Class<FuenteCopiloto>("FuenteCopiloto")({
  protocoloId: Schema.String,
  nombre: Schema.String,
  pagina: Schema.Number,
}) {}

export class PasoCopiloto extends Schema.Class<PasoCopiloto>("PasoCopiloto")({
  texto: Schema.String,
  fuente: FuenteCopiloto,
}) {}

/** Fixed, approved safety card. Never generated text. */
export class TarjetaFija extends Schema.Class<TarjetaFija>("TarjetaFija")({
  id: Schema.String,
  titulo: Schema.String,
  texto: Schema.String,
}) {}

/**
 * guia: steps with a source. sinFuente: we have no source for this; say so and point to a person.
 * urgente: only the fixed cards (physical danger or a person in crisis); no generated steps.
 */
export const ModoCopiloto = Schema.Literals(["guia", "sinFuente", "urgente"]);
export type ModoCopiloto = typeof ModoCopiloto.Type;

export class RespuestaCopiloto extends Schema.Class<RespuestaCopiloto>("RespuestaCopiloto")({
  situacion: SituacionCopiloto,
  modo: ModoCopiloto,
  /** Safety first. Always present when modo is urgente; may be empty otherwise. */
  seguridad: Schema.Array(TarjetaFija),
  /** What to do now: at most 3 steps, each with its source. Empty when urgente or sinFuente. */
  pasos: Schema.Array(PasoCopiloto),
  /** Up to 2 phrases to say. Empty when urgente. */
  frases: Schema.Array(Schema.String),
  /** One short self-care tip taken from the Manual. */
  cuidarte: Schema.String,
  /** Who to turn to (leader, security, 123). Always present. */
  aQuienAcudir: Schema.String,
  /** Case id to practice this situation afterwards, e.g. "C14". */
  practicarCasoId: Schema.optional(Schema.String),
  /** Always true: the copilot does not record the attention nor diagnose. */
  aviso: Schema.String,
}) {}

/** How the servant felt afterwards. Never stored with a person's identity; not a score. */
export const EstadoAnimo = Schema.Literals(["bien", "cargado", "necesito-hablar"]);
export type EstadoAnimo = typeof EstadoAnimo.Type;

export class CierreCopiloto extends Schema.Class<CierreCopiloto>("CierreCopiloto")({
  estado: EstadoAnimo,
}) {}

/** Fixed answer to the closing question. */
export class RespuestaCierre extends Schema.Class<RespuestaCierre>("RespuestaCierre")({
  estado: EstadoAnimo,
  mensaje: Schema.String,
  /** Present when the servant says "necesito-hablar": who to talk to. */
  aQuienAcudir: Schema.optional(Schema.String),
}) {}
