import * as Schema from "effect/Schema";
import { MIME_POR_FORMATO } from "./archivo.ts";
import { CodigoEntidad, Id, Instante } from "./comunes.ts";
import type { Contenido } from "./contenido.ts";

/** Output format for a personalized entity file. The original catalog file is never altered. */
export const FormatoExportacion = Schema.Literals(["pdf", "pptx"]);
export type FormatoExportacion = typeof FormatoExportacion.Type;

/** Whether the AI model drafted the contextualization or deterministic rules did. */
export const OrigenAdaptacion = Schema.Literals(["ia", "reglas"]);
export type OrigenAdaptacion = typeof OrigenAdaptacion.Type;

/** AI provider selectable for entity personalization (`auto` uses server env preference). */
export const ProveedorPersonalizacion = Schema.Literals(["auto", "claude", "foundry"]);
export type ProveedorPersonalizacion = typeof ProveedorPersonalizacion.Type;

/** Concrete AI provider that actually wrote the draft, or null when rules were used. */
export const ProveedorIa = Schema.Literals(["claude", "foundry"]);
export type ProveedorIa = typeof ProveedorIa.Type;

export const MAX_EJEMPLOS_ADAPTACION = 6;
export const MAX_NOTAS_ADAPTACION = 8;
export const MAX_DIAPOSITIVAS_ADAPTACION = 10;

/** A contextual example showing how the official material applies to the entity's reality. */
export const EjemploEntidad = Schema.Struct({
  situacion: Schema.NonEmptyString,
  aplicacion: Schema.NonEmptyString,
});
export type EjemploEntidad = typeof EjemploEntidad.Type;

/** One slide or section of the personalized guide/deck. */
export const DiapositivaAdaptada = Schema.Struct({
  titulo: Schema.NonEmptyString,
  puntos: Schema.NonEmptyArray(Schema.NonEmptyString),
});
export type DiapositivaAdaptada = typeof DiapositivaAdaptada.Type;

/** What the leader sends to request a personalized draft of a PDF, PPTX or DOCX material. */
export class PedidoPersonalizacion extends Schema.Class<PedidoPersonalizacion>(
  "PedidoPersonalizacion",
)({
  contenidoId: Id,
  objetivo: Schema.Trim.pipe(Schema.check(Schema.isMaxLength(500))),
  formatoExportacion: FormatoExportacion,
  proveedor: Schema.optionalKey(ProveedorPersonalizacion),
}) {}

const camposEstructurados = {
  contenidoId: Id,
  formatoExportacion: FormatoExportacion,
  tituloAdaptado: Schema.NonEmptyString.pipe(Schema.check(Schema.isMaxLength(180))),
  resumenContextual: Schema.NonEmptyString.pipe(Schema.check(Schema.isMaxLength(1200))),
  ejemplosEntidad: Schema.Array(EjemploEntidad).pipe(
    Schema.check(Schema.isMaxLength(MAX_EJEMPLOS_ADAPTACION)),
  ),
  notasPracticas: Schema.Array(Schema.NonEmptyString).pipe(
    Schema.check(Schema.isMaxLength(MAX_NOTAS_ADAPTACION)),
  ),
  diapositivas: Schema.Array(DiapositivaAdaptada).pipe(
    Schema.check(Schema.isMaxLength(MAX_DIAPOSITIVAS_ADAPTACION)),
  ),
  origen: OrigenAdaptacion,
};

/**
 * Previewable and editable draft returned before the leader creates the session. Keeps the
 * official source reference intact so no official procedure is invented (rule 3).
 */
export class BorradorAdaptacion extends Schema.Class<BorradorAdaptacion>("BorradorAdaptacion")({
  ...camposEstructurados,
  fuenteOficial: Schema.NonEmptyString,
  extractoOriginalUsado: Schema.Boolean,
  proveedorIa: Schema.NullOr(ProveedorIa),
}) {}

/** What the leader confirms (optionally edited) to generate and save the entity file. */
export class DatosAdaptacion extends Schema.Class<DatosAdaptacion>("DatosAdaptacion")(
  camposEstructurados,
) {}

/**
 * Persisted personalized adaptation tied to one session, one catalog material and one entity.
 * Includes both the structured text and metadata for the generated downloadable PDF or PPTX.
 */
export class AdaptacionSesion extends Schema.Class<AdaptacionSesion>("AdaptacionSesion")({
  id: Id,
  sesionId: Id,
  entidad: CodigoEntidad,
  ...camposEstructurados,
  fuenteOficial: Schema.NonEmptyString,
  mime: Schema.NonEmptyString,
  tamanoBytes: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  paginas: Schema.NullOr(Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1)))),
  creadaEn: Instante,
}) {}

/** The catalog content is not a document or presentation file that can be personalized. */
export class MaterialNoPersonalizable extends Schema.TaggedError<MaterialNoPersonalizable>()(
  "MaterialNoPersonalizable",
  { motivo: Schema.NonEmptyString },
  { httpApiStatus: 422 },
) {}

/** The requested personalized adaptation does not exist or is not visible to this user. */
export class AdaptacionNoEncontrada extends Schema.TaggedError<AdaptacionNoEncontrada>()(
  "AdaptacionNoEncontrada",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

/**
 * Only document and presentation materials (PDF, PPTX, PPT, DOCX) can be personalized into an
 * entity-adapted PDF or PPTX. Protocols, cards, cases and videos stay untouched.
 */
export const esMaterialPersonalizable = (contenido: Pick<Contenido, "tipo">): boolean =>
  contenido.tipo === "documento" || contenido.tipo === "presentacion";

/** Default export format matching the original material kind. */
export const formatoSugeridoPara = (contenido: Pick<Contenido, "tipo">): FormatoExportacion =>
  contenido.tipo === "presentacion" ? "pptx" : "pdf";

/** MIME type of the exported adapted file. */
export const mimeDeExportacion = (formato: FormatoExportacion): string =>
  formato === "pptx" ? MIME_POR_FORMATO.pptx : MIME_POR_FORMATO.pdf;
