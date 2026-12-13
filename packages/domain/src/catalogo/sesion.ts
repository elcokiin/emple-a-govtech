import * as Schema from "effect/Schema";
import { AdaptacionSesion } from "./adaptacion.ts";
import { Fecha, Id, Instante, UrlHttps, diasEntre } from "./comunes.ts";
import { Contenido } from "./contenido.ts";
import { CodigoTema } from "./matriz.ts";

/** Most items a session can point to; the same limit as a micro-course's lessons. */
export const MAX_CONTENIDOS_SESION = 12;

const Cupo = Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0)));

const terminaDespues = <A extends { readonly inicio: string; readonly fin: string }>(agenda: A) =>
  Date.parse(agenda.fin) <= Date.parse(agenda.inicio)
    ? { path: ["fin"], issue: "la sesión termina antes de empezar" }
    : undefined;

/** In person: a date and time, a place and a number of seats. */
export const AgendaPresencial = Schema.Struct({
  modalidad: Schema.Literal("presencial"),
  inicio: Instante,
  fin: Instante,
  lugar: Schema.NonEmptyString,
  cupo: Cupo,
}).pipe(Schema.check(Schema.makeFilter(terminaDespues)));

/** Live online: a date and time, an https link and a number of seats. */
export const AgendaSincronica = Schema.Struct({
  modalidad: Schema.Literal("virtual_sincronica"),
  inicio: Instante,
  fin: Instante,
  enlace: UrlHttps,
  cupo: Cupo,
}).pipe(Schema.check(Schema.makeFilter(terminaDespues)));

/** Self-study: a window of days to complete the content, without seats. */
export const AgendaAsincronica = Schema.Struct({
  modalidad: Schema.Literal("virtual_asincronica"),
  disponibleDesde: Fecha,
  disponibleHasta: Fecha,
}).pipe(
  Schema.check(
    Schema.makeFilter((agenda) =>
      diasEntre(agenda.disponibleDesde, agenda.disponibleHasta) < 0
        ? { path: ["disponibleHasta"], issue: "la ventana termina antes de empezar" }
        : undefined,
    ),
  ),
);

/** When and where a session happens; the fields depend on its modality (matrix 2026). */
export const AgendaSesion = Schema.Union([AgendaPresencial, AgendaSincronica, AgendaAsincronica]);
export type AgendaSesion = typeof AgendaSesion.Type;

const camposDatos = {
  titulo: Schema.NonEmptyString,
  descripcion: Schema.String,
  tema: CodigoTema,
  agenda: AgendaSesion,
  /** Published catalog content the session works on, in order. */
  contenidoIds: Schema.Array(Id).pipe(
    Schema.check(Schema.isMaxLength(MAX_CONTENIDOS_SESION)),
    Schema.check(
      Schema.makeFilter((ids) =>
        new Set(ids).size === ids.length ? undefined : "un contenido aparece dos veces",
      ),
    ),
  ),
};

/** What the EHS team fills in to schedule a session. Self-study needs at least one content. */
export class DatosSesion extends Schema.Class<DatosSesion>("DatosSesion")(
  Schema.Struct(camposDatos).pipe(
    Schema.check(
      Schema.makeFilter((datos) =>
        datos.agenda.modalidad === "virtual_asincronica" && datos.contenidoIds.length === 0
          ? { path: ["contenidoIds"], issue: "el autoestudio necesita al menos un contenido" }
          : undefined,
      ),
    ),
  ),
) {}

/**
 * `pendiente`: an in-person session a leader scheduled, waiting for a trainer or admin.
 * `rechazada`: a pending session that was not approved. Neither takes registrations.
 */
export const EstadoSesion = Schema.Literals(["programada", "pendiente", "rechazada", "cancelada"]);
export type EstadoSesion = typeof EstadoSesion.Type;

export class Sesion extends Schema.Class<Sesion>("Sesion")({
  id: Id,
  ...camposDatos,
  estado: EstadoSesion,
  motivoCancelacion: Schema.NullOr(Schema.NonEmptyString),
  /** Entity whose servers can see it; null when it is open to everyone. */
  entidad: Schema.NullOr(Schema.NonEmptyString),
  motivoRechazo: Schema.NullOr(Schema.NonEmptyString),
  creadaPor: Id,
  creadaEn: Instante,
}) {}

/**
 * Where a caregiver stands in a session. `inscrito` holds a seat, `en_espera` waits for one,
 * `asistio` counts as a session for the PIN.
 */
export const EstadoInscripcion = Schema.Literals([
  "inscrito",
  "en_espera",
  "cancelado",
  "asistio",
  "no_asistio",
]);
export type EstadoInscripcion = typeof EstadoInscripcion.Type;

/** Only the caregiver's id is stored (Ley 1581): names come from the profile when shown. */
export class Inscripcion extends Schema.Class<Inscripcion>("Inscripcion")({
  sesionId: Id,
  cuidadorId: Id,
  estado: EstadoInscripcion,
  /** 1 for the first in line; null when not waiting. */
  posicionEspera: Schema.NullOr(Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0)))),
  inscritoEn: Instante,
}) {}

/** A session with its seat count, for lists. `miInscripcion` is the caller's, if any. */
export class SesionConCupo extends Schema.Class<SesionConCupo>("SesionConCupo")({
  sesion: Sesion,
  inscritos: Schema.Int,
  enEspera: Schema.Int,
  asistieron: Schema.Int,
  /** Free seats; null for self-study, which has no limit. */
  cuposLibres: Schema.NullOr(Schema.Int),
  miInscripcion: Schema.NullOr(Inscripcion),
}) {}

/** A session with its content and any entity-personalized materials, for its own page. */
export class SesionDetalle extends Schema.Class<SesionDetalle>("SesionDetalle")({
  resumen: SesionConCupo,
  contenidos: Schema.Array(Contenido),
  adaptaciones: Schema.Array(AdaptacionSesion),
}) {}

export class MotivoCancelacion extends Schema.Class<MotivoCancelacion>("MotivoCancelacion")({
  motivo: Schema.NonEmptyString,
}) {}

export class MarcaAsistencia extends Schema.Class<MarcaAsistencia>("MarcaAsistencia")({
  cuidadorId: Id,
  asistio: Schema.Boolean,
}) {}

export class SesionNoEncontrada extends Schema.TaggedError<SesionNoEncontrada>()(
  "SesionNoEncontrada",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The session's data breaks a rule the schema cannot see, e.g. content that is not published. */
export class SesionInvalida extends Schema.TaggedError<SesionInvalida>()(
  "SesionInvalida",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 422 },
) {}

/** Registering, cancelling or taking attendance is not possible now. */
export class InscripcionNoPermitida extends Schema.TaggedError<InscripcionNoPermitida>()(
  "InscripcionNoPermitida",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 409 },
) {}

const hoy = (ahora: Date) => ahora.toISOString().slice(0, 10);

/**
 * Whether a caregiver can still register or cancel: the session is scheduled and has not started
 * (self-study: its window has not ended). Returns the reason when not.
 */
export const motivoSinInscripcion = (sesion: Sesion, ahora: Date): string | undefined => {
  if (sesion.estado === "cancelada") {
    return "La sesión fue cancelada";
  }
  if (sesion.estado === "pendiente") {
    return "La sesión espera aprobación";
  }
  if (sesion.estado === "rechazada") {
    return "La sesión no fue aprobada";
  }
  const agenda = sesion.agenda;
  if (agenda.modalidad === "virtual_asincronica") {
    return diasEntre(hoy(ahora), agenda.disponibleHasta) < 0
      ? "El autoestudio ya cerró"
      : undefined;
  }
  return Date.parse(agenda.inicio) <= ahora.getTime() ? "La sesión ya empezó" : undefined;
};

/**
 * Whether the team can take attendance: only live sessions (in person or online), once they have
 * started. Self-study is marked as attended when the caregiver completes its content.
 */
export const motivoSinAsistencia = (sesion: Sesion, ahora: Date): string | undefined => {
  if (sesion.estado !== "programada") {
    return "La sesión no está programada";
  }
  const agenda = sesion.agenda;
  if (agenda.modalidad === "virtual_asincronica") {
    return "El autoestudio se marca solo al completar su contenido";
  }
  return Date.parse(agenda.inicio) > ahora.getTime() ? "La sesión todavía no empieza" : undefined;
};

/** In-person sessions of a leader need a trainer's or admin's approval; the rest open at once. */
export const estadoInicialDeLider = (agenda: AgendaSesion): "programada" | "pendiente" =>
  agenda.modalidad === "presencial" ? "pendiente" : "programada";

/** Seats of a session, or null for self-study, which takes everyone. */
export const cupoDe = (agenda: AgendaSesion): number | null =>
  agenda.modalidad === "virtual_asincronica" ? null : agenda.cupo;

/** A new registration holds a seat while there is one; otherwise it waits in line. */
export const estadoAlInscribirse = (
  cupo: number | null,
  ocupados: number,
): "inscrito" | "en_espera" => (cupo === null || ocupados < cupo ? "inscrito" : "en_espera");

/** The day a session counts for: its start, or the end of a self-study window. */
export const fechaDeLaSesion = (agenda: AgendaSesion): string =>
  agenda.modalidad === "virtual_asincronica" ? agenda.disponibleHasta : agenda.inicio.slice(0, 10);
