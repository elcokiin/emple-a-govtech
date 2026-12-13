import * as Schema from "effect/Schema";
import { AccionRevision } from "./revision.ts";
import { EstadoContenido } from "./contenido.ts";

export class ContenidoNoEncontrado extends Schema.TaggedError<ContenidoNoEncontrado>()(
  "ContenidoNoEncontrado",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The approval flow does not allow this action from the current status. */
export class TransicionNoPermitida extends Schema.TaggedError<TransicionNoPermitida>()(
  "TransicionNoPermitida",
  { estado: EstadoContenido, accion: AccionRevision },
  { httpApiStatus: 409 },
) {}

/** Nobody approves what they created. */
export class RevisorEsAutor extends Schema.TaggedError<RevisorEsAutor>()(
  "RevisorEsAutor",
  { contenidoId: Schema.String },
  { httpApiStatus: 403 },
) {}

/** The user does not have the role the action needs (autor or revisor). */
export class RolNoAutorizado extends Schema.TaggedError<RolNoAutorizado>()(
  "RolNoAutorizado",
  { rolRequerido: Schema.Literals(["autor", "revisor", "cuidador", "lider", "admin"]) },
  { httpApiStatus: 403 },
) {}

/** Sending to review or publishing needs every mandatory checklist item. */
export class ListaDeChequeoIncompleta extends Schema.TaggedError<ListaDeChequeoIncompleta>()(
  "ListaDeChequeoIncompleta",
  { faltantes: Schema.NonEmptyArray(Schema.NonEmptyString) },
  { httpApiStatus: 422 },
) {}

/** A permit needs its evidence and the accepted declaration of the person responsible. */
export class PermisoInvalido extends Schema.TaggedError<PermisoInvalido>()(
  "PermisoInvalido",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 422 },
) {}

/** Only the person who created a draft can edit it or send it to review. */
export class NoEsElAutor extends Schema.TaggedError<NoEsElAutor>()(
  "NoEsElAutor",
  { contenidoId: Schema.String },
  { httpApiStatus: 403 },
) {}

/** There is already a draft or a version in review for this code. */
export class BorradorExistente extends Schema.TaggedError<BorradorExistente>()(
  "BorradorExistente",
  { codigo: Schema.String, contenidoId: Schema.String },
  { httpApiStatus: 409 },
) {}

export class PermisoNoEncontrado extends Schema.TaggedError<PermisoNoEncontrado>()(
  "PermisoNoEncontrado",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The evidence file is missing, too large, of another type than declared, or of another content. */
export class EvidenciaInvalida extends Schema.TaggedError<EvidenciaInvalida>()(
  "EvidenciaInvalida",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 422 },
) {}
