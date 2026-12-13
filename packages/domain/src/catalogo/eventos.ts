import * as Schema from "effect/Schema";
import { CodigoCompetencia } from "./competencia.ts";
import { Fecha, Id, Instante } from "./comunes.ts";
import { CodigoContenido, TipoContenido } from "./contenido.ts";
import { Ciclo, CodigoEje, CodigoTema, Modalidad } from "./matriz.ts";
import { EstadoArchivo } from "./archivo.ts";

/**
 * Events the catalog emits (scope §5.2). They are written to the outbox in the same transaction as
 * the change and published later, so a consumer never sees an event for a change that rolled back.
 */
export const ContenidoPublicado = Schema.TaggedStruct("ContenidoPublicado", {
  contenidoId: Id,
  codigo: CodigoContenido,
  tipo: TipoContenido,
  version: Schema.Int,
  eje: CodigoEje,
  tema: CodigoTema,
  subtemaId: Schema.NullOr(Id),
  ciclo: Ciclo,
  competencias: Schema.Array(CodigoCompetencia),
});

export const ProtocoloActualizado = Schema.TaggedStruct("ProtocoloActualizado", {
  codigo: CodigoContenido,
  versionAnterior: Schema.Int,
  versionNueva: Schema.Int,
  cambioRelevante: Schema.Boolean,
});

export const ArchivoProcesado = Schema.TaggedStruct("ArchivoProcesado", {
  archivoId: Id,
  contenidoId: Id,
  estado: EstadoArchivo,
  motivoRechazo: Schema.NullOr(Schema.NonEmptyString),
});

export const ContenidoRetirado = Schema.TaggedStruct("ContenidoRetirado", {
  contenidoId: Id,
  codigo: CodigoContenido,
  motivo: Schema.NonEmptyString,
});

export const PermisoPorVencer = Schema.TaggedStruct("PermisoPorVencer", {
  contenidoId: Id,
  permisoId: Id,
  vigenteHasta: Fecha,
});

export const ReglaPinCambiada = Schema.TaggedStruct("ReglaPinCambiada", {
  reglaId: Id,
  vigenteDesde: Fecha,
});

/** Only the caregiver's id travels; never a name or any other personal data. */
export const ContenidoCompletado = Schema.TaggedStruct("ContenidoCompletado", {
  cuidadorId: Id,
  contenidoId: Id,
  tipo: TipoContenido,
  eje: CodigoEje,
  tema: CodigoTema,
  horasEquivalentes: Schema.NullOr(Schema.Number),
  puntaje: Schema.NullOr(Schema.Number),
  completadoEn: Instante,
});

/**
 * A caregiver attended a session, or completed a self-study one (scope §5.2). Mi Ruta counts it as
 * a session for the PIN when `valida` is true. Only the caregiver's id travels.
 */
export const AsistenciaRegistrada = Schema.TaggedStruct("AsistenciaRegistrada", {
  cuidadorId: Id,
  sesionId: Id,
  eje: CodigoEje,
  tema: CodigoTema,
  modalidad: Modalidad,
  fecha: Fecha,
  valida: Schema.Boolean,
});

/** A caregiver earned a badge of the learning route; gamification (E07) can react to it. */
export const InsigniaObtenida = Schema.TaggedStruct("InsigniaObtenida", {
  cuidadorId: Id,
  insignia: Schema.NonEmptyString,
  obtenidaEn: Instante,
});

export const EventoCatalogo = Schema.Union([
  ContenidoPublicado,
  ProtocoloActualizado,
  ArchivoProcesado,
  ContenidoRetirado,
  PermisoPorVencer,
  ReglaPinCambiada,
  ContenidoCompletado,
  AsistenciaRegistrada,
  InsigniaObtenida,
]);
export type EventoCatalogo = typeof EventoCatalogo.Type;
