import * as Schema from "effect/Schema";
import { Fecha, Id, Instante, diasEntre } from "./comunes.ts";

/** Kind of usage permit (scope §3.8, decision D3). */
export const TipoPermiso = Schema.Literals([
  "propio_ddcs",
  "aliado_autorizado",
  "licencia_abierta",
  "plataforma_externa",
  "autorizacion_imagen",
]);
export type TipoPermiso = typeof TipoPermiso.Type;

/** What the permit allows. The app only offers what is here (no download without `descargar`). */
export const AlcancePermiso = Schema.Literals([
  "mostrar",
  "descargar",
  "modificar",
  "kits",
  "fuente_ia",
]);
export type AlcancePermiso = typeof AlcancePermiso.Type;

export const EstadoPermiso = Schema.Literals(["vigente", "por_vencer", "vencido", "revocado"]);
export type EstadoPermiso = typeof EstadoPermiso.Type;

/** Days before expiry when a permit counts as `por_vencer` and the author and reviewer are told. */
export const DIAS_AVISO_VENCIMIENTO = 30;

/**
 * One version of a usage permit. The record is insert-only: a change is a new version that points
 * to the previous one, and revoking records the reason. The person who registers it uploads the
 * evidence and accepts the declaration, and answers for it (decision D5).
 *
 * For `autorizacion_imagen` the holder is personal data (Ley 1581): it is stored encrypted and only
 * the person who uploaded it, the reviewer and the console administrator can read it.
 */
export class PermisoUso extends Schema.Class<PermisoUso>("PermisoUso")(
  Schema.Struct({
    id: Id,
    contenidoId: Id,
    version: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
    versionAnteriorId: Schema.NullOr(Id),
    tipo: TipoPermiso,
    titular: Schema.NonEmptyString,
    otorgadoPor: Schema.NonEmptyString,
    alcance: Schema.NonEmptyArray(AlcancePermiso),
    licenciaCondiciones: Schema.NonEmptyString,
    evidenciaArchivoId: Id,
    declaracionAceptada: Schema.Literal(true),
    otorgadoEn: Fecha,
    vigenteHasta: Schema.NullOr(Fecha),
    revocadoEn: Schema.NullOr(Instante),
    motivoRevocacion: Schema.NullOr(Schema.NonEmptyString),
    registradoPor: Id,
    registradoEn: Instante,
  }).pipe(
    Schema.check(
      Schema.makeFilter((permiso) =>
        (permiso.revocadoEn === null) === (permiso.motivoRevocacion === null)
          ? undefined
          : { path: ["motivoRevocacion"], issue: "revocar un permiso exige el motivo" },
      ),
      Schema.makeFilter((permiso) =>
        permiso.vigenteHasta !== null && diasEntre(permiso.otorgadoEn, permiso.vigenteHasta) < 0
          ? { path: ["vigenteHasta"], issue: "la vigencia termina antes de otorgarse" }
          : undefined,
      ),
      Schema.makeFilter((permiso) =>
        (permiso.version === 1) === (permiso.versionAnteriorId === null)
          ? undefined
          : {
              path: ["versionAnteriorId"],
              issue: "solo la primera versión no tiene versión anterior",
            },
      ),
    ),
  ),
) {}

/** Status of a permit on a given date. It is computed, never stored, so it cannot go stale. */
export const estadoPermiso = (permiso: PermisoUso, hoy: string): EstadoPermiso => {
  if (permiso.revocadoEn !== null) {
    return "revocado";
  }
  if (permiso.vigenteHasta === null) {
    return "vigente";
  }
  const diasRestantes = diasEntre(hoy, permiso.vigenteHasta);
  if (diasRestantes < 0) {
    return "vencido";
  }
  return diasRestantes <= DIAS_AVISO_VENCIMIENTO ? "por_vencer" : "vigente";
};

/** A permit still allows its uses while it is `vigente` or `por_vencer`. */
export const permisoEnVigor = (permiso: PermisoUso, hoy: string): boolean => {
  const estado = estadoPermiso(permiso, hoy);
  return estado === "vigente" || estado === "por_vencer";
};

/**
 * Latest version of each permit chain. Older versions stay in the history but no longer decide
 * anything.
 */
export const versionesActuales = (
  permisos: ReadonlyArray<PermisoUso>,
): ReadonlyArray<PermisoUso> => {
  const reemplazados = new Set(
    permisos.flatMap((permiso) =>
      permiso.versionAnteriorId === null ? [] : [permiso.versionAnteriorId],
    ),
  );
  return permisos.filter((permiso) => !reemplazados.has(permiso.id));
};

/** True when, on `hoy`, the content has at least one current permit that allows `uso`. */
export const permiteUso = (
  permisos: ReadonlyArray<PermisoUso>,
  uso: AlcancePermiso,
  hoy: string,
): boolean =>
  versionesActuales(permisos).some(
    (permiso) => permisoEnVigor(permiso, hoy) && permiso.alcance.includes(uso),
  );

// ---------------------------------------------------------------------------------------------
// Registering permits and their evidence (scope §3.8)
// ---------------------------------------------------------------------------------------------

/** File types accepted as evidence: a signed PDF, a screenshot or a photo of the authorization. */
export const MimeEvidencia = Schema.Literals(["application/pdf", "image/png", "image/jpeg"]);
export type MimeEvidencia = typeof MimeEvidencia.Type;

/** Largest evidence file accepted, in bytes (5 MB). */
export const MAX_BYTES_EVIDENCIA = 5 * 1_048_576;

/** An evidence file sent by the person responsible, base64-encoded. */
export const NuevaEvidencia = Schema.Struct({
  nombre: Schema.NonEmptyString.pipe(Schema.check(Schema.isMaxLength(120))),
  mime: MimeEvidencia,
  contenidoBase64: Schema.NonEmptyString,
});
export type NuevaEvidencia = typeof NuevaEvidencia.Type;

/** An evidence file as the reviewer downloads it. */
export class EvidenciaDescargada extends Schema.Class<EvidenciaDescargada>("EvidenciaDescargada")({
  nombre: Schema.NonEmptyString,
  mime: MimeEvidencia,
  contenidoBase64: Schema.NonEmptyString,
}) {}

/**
 * A permit to register. The declaration must be accepted and the evidence must already be uploaded
 * for this content. `reemplazaA` renews or corrects a permit: the new one becomes the next version
 * and the old one stays in the history.
 */
export const NuevoPermiso = Schema.Struct({
  tipo: TipoPermiso,
  titular: Schema.NonEmptyString,
  otorgadoPor: Schema.NonEmptyString,
  alcance: Schema.NonEmptyArray(AlcancePermiso),
  licenciaCondiciones: Schema.NonEmptyString,
  evidenciaArchivoId: Id,
  declaracionAceptada: Schema.Literal(true),
  otorgadoEn: Fecha,
  vigenteHasta: Schema.NullOr(Fecha),
  reemplazaA: Schema.optionalKey(Id),
});
export type NuevoPermiso = typeof NuevoPermiso.Type;

export const MotivoRevocacion = Schema.Struct({ motivo: Schema.NonEmptyString });

/** What the console shows for a permit: the record and its status on the day it is read. */
export class PermisoConEstado extends Schema.Class<PermisoConEstado>("PermisoConEstado")({
  permiso: PermisoUso,
  estado: EstadoPermiso,
  actual: Schema.Boolean,
}) {}

/** Shown instead of the holder of an image authorization to anyone who may not read it. */
export const TITULAR_PROTEGIDO = "Autorización de imagen registrada";

/** What a daily expiry check did. */
export class ResumenVencimientos extends Schema.Class<ResumenVencimientos>("ResumenVencimientos")({
  avisados: Schema.Array(Schema.String),
  retirados: Schema.Array(Schema.String),
}) {}
