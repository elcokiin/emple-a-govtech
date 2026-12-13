import * as Schema from "effect/Schema";
import { CodigoEntidad, ColorHex, Id } from "./comunes.ts";
import { Canal, CodigoTema, Modalidad } from "./matriz.ts";
import { SesionConCupo } from "./sesion.ts";

/** Groups under this size show no totals, so nobody can be singled out (rule 1). */
export const MINIMO_PERSONAS_ENTIDAD = 5;

export { CodigoEntidad };

/**
 * A district entity with its service context and visual identity. Leaders see totals, schedule
 * sessions and personalize catalog documents/presentations for their entity's reality.
 */
export class Entidad extends Schema.Class<Entidad>("Entidad")({
  codigo: CodigoEntidad,
  nombre: Schema.NonEmptyString,
  descripcion: Schema.String,
  tramitesFrecuentes: Schema.Array(Schema.NonEmptyString),
  canalesPrincipales: Schema.Array(Canal),
  poblacionFrecuente: Schema.String,
  colorPrimario: ColorHex,
}) {}

/** Which entity a user belongs to; set by an administrator. */
export class MiembroEntidad extends Schema.Class<MiembroEntidad>("MiembroEntidad")({
  usuarioId: Schema.NonEmptyString,
  entidad: CodigoEntidad,
}) {}

export class AsignacionEntidad extends Schema.Class<AsignacionEntidad>("AsignacionEntidad")({
  entidad: Schema.NullOr(CodigoEntidad),
}) {}

/** Whether a published content can be used by leaders (set by the EHS team). */
export class HabilitacionLider extends Schema.Class<HabilitacionLider>("HabilitacionLider")({
  habilitado: Schema.Boolean,
}) {}

/** Totals of an entity's servers. Only from `MINIMO_PERSONAS_ENTIDAD` people. */
export class TotalesEntidad extends Schema.Class<TotalesEntidad>("TotalesEntidad")({
  activosUltimos30Dias: Schema.Int,
  contenidosCompletados: Schema.Int,
  asistencias: Schema.Int,
  insignias: Schema.Int,
  /** Topics with leader content where the entity has done least, most urgent first. */
  temasPorReforzar: Schema.Array(CodigoTema),
}) {}

/** The leader's home: the entity, its totals when there are enough people, and its sessions. */
export class ResumenEntidad extends Schema.Class<ResumenEntidad>("ResumenEntidad")({
  entidad: Entidad,
  personas: Schema.Int,
  totales: Schema.NullOr(TotalesEntidad),
  sesiones: Schema.Array(SesionConCupo),
}) {}

export const EstadoParticipacion = Schema.Literals([
  "inscrito",
  "en_espera",
  "cancelado",
  "asistio",
  "no_asistio",
]);

/**
 * One person in a session the leader scheduled: name and participation only. Never practice
 * results, Cuéntame or streaks (rule 1).
 */
export class Participante extends Schema.Class<Participante>("Participante")({
  cuidadorId: Schema.NonEmptyString,
  nombre: Schema.String,
  estado: EstadoParticipacion,
}) {}

/** What the leader asks the recommender for. */
export class PedidoRecomendacion extends Schema.Class<PedidoRecomendacion>("PedidoRecomendacion")({
  objetivo: Schema.Trim.pipe(
    Schema.check(Schema.isNonEmpty()),
    Schema.check(Schema.isMaxLength(500)),
  ),
  modalidad: Modalidad,
}) {}

/**
 * A proposed session or course. Content always comes from what the EHS team enabled for leaders:
 * the recommender never invents content (rule 3). `origen` says whether the AI model wrote it or
 * the rules used when the model is not available.
 */
export class PropuestaSesion extends Schema.Class<PropuestaSesion>("PropuestaSesion")({
  titulo: Schema.NonEmptyString,
  descripcion: Schema.String,
  tema: CodigoTema,
  contenidoIds: Schema.Array(Id),
  justificacion: Schema.NonEmptyString,
  origen: Schema.Literals(["ia", "reglas"]),
}) {}

/** The leader is not assigned to any entity yet. */
export class SinEntidad extends Schema.TaggedError<SinEntidad>()(
  "SinEntidad",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 409 },
) {}
