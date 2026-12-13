import * as Schema from "effect/Schema";
import { CompetenciaPeso } from "./competencia.ts";
import { Cita, Fecha, Id, Instante, UrlHttps } from "./comunes.ts";
import { Canal, Ciclo, CodigoTema, Modalidad } from "./matriz.ts";

/** Lifecycle of a content version: borrador → revision → publicado → retirado. */
export const EstadoContenido = Schema.Literals(["borrador", "revision", "publicado", "retirado"]);
export type EstadoContenido = typeof EstadoContenido.Type;

/** Teaching-material kinds; they share the `Recurso` body. */
export const TipoRecurso = Schema.Literals([
  "video",
  "presentacion",
  "documento",
  "imagen",
  "audio",
  "enlace",
]);
export type TipoRecurso = typeof TipoRecurso.Type;

export const TipoContenido = Schema.Literals([
  "protocolo",
  "caso",
  "tarjeta",
  "curso",
  "video",
  "presentacion",
  "documento",
  "imagen",
  "audio",
  "enlace",
]);
export type TipoContenido = typeof TipoContenido.Type;

/** Code of a piece of content: `P-2.7`, `C-3`, `CASO-2.7-1`, `T-0012`. */
export const CodigoContenido = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[A-Z]+(?:-[0-9A-Z]+(?:\.[0-9]+)*)+$/u)),
);

const MAX_TEMAS_RELACIONADOS = 2;
const MAX_EXPLICACION = 280;
export const MAX_LECCIONES_CURSO = 12;
export const MAX_DURACION_CURSO_MIN = 120;

// ---------------------------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------------------------

/**
 * Where a piece of content sits in the yearly matrix. One main topic, up to two related topics,
 * and competencies with weight. The axis is not stored: it comes from the topic.
 */
export const Clasificacion = Schema.Struct({
  tema: CodigoTema,
  subtemaId: Schema.NullOr(Id),
  ciclo: Ciclo,
  temasRelacionados: Schema.Array(CodigoTema).pipe(
    Schema.check(Schema.isMaxLength(MAX_TEMAS_RELACIONADOS)),
  ),
  competencias: Schema.Array(CompetenciaPeso),
  modalidades: Schema.NonEmptyArray(Modalidad),
  poblacionObjetivo: Schema.NonEmptyString,
  canales: Schema.Array(Canal),
  roles: Schema.Array(Schema.NonEmptyString),
}).pipe(
  Schema.check(
    Schema.makeFilter((clasificacion) =>
      clasificacion.temasRelacionados.includes(clasificacion.tema)
        ? {
            path: ["temasRelacionados"],
            issue: "un tema relacionado no puede ser el tema principal",
          }
        : undefined,
    ),
    Schema.makeFilter((clasificacion) => {
      const codigos = clasificacion.competencias.map((item) => item.competencia);
      return new Set(codigos).size === codigos.length
        ? undefined
        : { path: ["competencias"], issue: "una competencia aparece dos veces" };
    }),
  ),
);
export type Clasificacion = typeof Clasificacion.Type;

// ---------------------------------------------------------------------------------------------
// Bodies, one per kind
// ---------------------------------------------------------------------------------------------

export const TipoProtocolo = Schema.Literals(["poblacional", "situacional", "canal"]);

export const Norma = Schema.Struct({
  norma: Schema.NonEmptyString,
  enlace: Schema.NullOr(UrlHttps),
});

/** A Manual V3 protocol: definition, what to do, suggested and avoided phrases, legal frame. */
export const CuerpoProtocolo = Schema.Struct({
  tipo: Schema.Literal("protocolo"),
  tipoProtocolo: TipoProtocolo,
  capitulo: Schema.NonEmptyString,
  pagina: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  definicion: Schema.NonEmptyString,
  queHacer: Schema.NonEmptyArray(Schema.NonEmptyString),
  frasesSugeridas: Schema.Array(Schema.NonEmptyString),
  frasesEvitar: Schema.Array(Schema.NonEmptyString),
  marcoNormativo: Schema.Array(Norma),
  vigenciaMeses: Schema.NullOr(Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1)))),
});

export const Dificultad = Schema.Literals(["tranquilo", "predispuesto", "exaltado"]);

/** A practice case: situation and expected action. The catalog defines it; the simulator runs it. */
export const CuerpoCaso = Schema.Struct({
  tipo: Schema.Literal("caso"),
  protocoloCodigo: CodigoContenido,
  situacion: Schema.NonEmptyString,
  accionEsperada: Schema.NonEmptyString,
  erroresComunes: Schema.Array(Schema.NonEmptyString),
  personaCiudadano: Schema.NonEmptyString,
  dificultad: Dificultad,
  canal: Canal,
});

export const FormatoTarjeta = Schema.Literals(["opcion", "vf", "frase", "situacion"]);

export const OpcionTarjeta = Schema.Struct({
  id: Schema.NonEmptyString,
  texto: Schema.NonEmptyString,
});

/** A Reto Diario card. The explanation is short and every correct answer is one of the options. */
export const CuerpoTarjeta = Schema.Struct({
  tipo: Schema.Literal("tarjeta"),
  protocoloCodigo: Schema.NullOr(CodigoContenido),
  formato: FormatoTarjeta,
  enunciado: Schema.NonEmptyString,
  opciones: Schema.Array(OpcionTarjeta).pipe(Schema.check(Schema.isMinLength(2))),
  correctas: Schema.NonEmptyArray(Schema.NonEmptyString),
  explicacion: Schema.NonEmptyString.pipe(Schema.check(Schema.isMaxLength(MAX_EXPLICACION))),
  mediaUrl: Schema.NullOr(UrlHttps),
}).pipe(
  Schema.check(
    Schema.makeFilter((tarjeta) => {
      const ids = tarjeta.opciones.map((opcion) => opcion.id);
      return new Set(ids).size === ids.length
        ? undefined
        : { path: ["opciones"], issue: "dos opciones tienen el mismo id" };
    }),
    Schema.makeFilter((tarjeta) => {
      const ids = new Set(tarjeta.opciones.map((opcion) => opcion.id));
      return tarjeta.correctas.every((id) => ids.has(id))
        ? undefined
        : { path: ["correctas"], issue: "una respuesta correcta no está entre las opciones" };
    }),
    Schema.makeFilter((tarjeta) =>
      tarjeta.formato === "vf" && tarjeta.opciones.length !== 2
        ? { path: ["opciones"], issue: "una tarjeta de verdadero o falso tiene dos opciones" }
        : undefined,
    ),
  ),
);

export const FormatoRecurso = Schema.Literals([
  "mp4",
  "pptx",
  "ppt",
  "pdf",
  "docx",
  "png",
  "jpg",
  "webp",
  "mp3",
  "m4a",
  "url",
]);
export type FormatoRecurso = typeof FormatoRecurso.Type;

export const ProveedorVideo = Schema.Literals(["blob", "stream", "youtube"]);

/** Accepted formats per material kind (scope §3.7). A video may also be a link (Stream, YouTube). */
export const FORMATOS_POR_TIPO = {
  video: ["mp4", "url"],
  presentacion: ["pptx", "ppt", "pdf"],
  documento: ["pdf", "docx"],
  imagen: ["png", "jpg", "webp"],
  audio: ["mp3", "m4a"],
  enlace: ["url"],
} satisfies { readonly [Tipo in TipoRecurso]: ReadonlyArray<FormatoRecurso> };

/** True when `formato` is accepted for a material of kind `tipo`. */
export const formatoAdmitido = (tipo: TipoRecurso, formato: FormatoRecurso): boolean => {
  const admitidos: ReadonlyArray<FormatoRecurso> = FORMATOS_POR_TIPO[tipo];
  return admitidos.includes(formato);
};

/** Teaching material: video, slides, document, image, audio or external link. */
export const CuerpoRecurso = Schema.Struct({
  tipo: TipoRecurso,
  formato: FormatoRecurso,
  proveedorVideo: Schema.NullOr(ProveedorVideo),
  urlExterna: Schema.NullOr(UrlHttps),
  autorFuente: Schema.NonEmptyString,
  permiteDescarga: Schema.Boolean,
  transcripcion: Schema.NullOr(Schema.NonEmptyString),
  textoAlternativo: Schema.NullOr(Schema.NonEmptyString),
  personasIdentificables: Schema.Boolean,
}).pipe(
  Schema.check(
    Schema.makeFilter((recurso) =>
      formatoAdmitido(recurso.tipo, recurso.formato)
        ? undefined
        : { path: ["formato"], issue: `el formato ${recurso.formato} no aplica a ${recurso.tipo}` },
    ),
    Schema.makeFilter((recurso) =>
      recurso.formato === "url" && recurso.urlExterna === null
        ? { path: ["urlExterna"], issue: "un enlace necesita su URL" }
        : undefined,
    ),
    Schema.makeFilter((recurso) =>
      recurso.proveedorVideo === "youtube" &&
      (recurso.urlExterna === null || urlYouTube(recurso.urlExterna) === undefined)
        ? { path: ["urlExterna"], issue: "el enlace no es un video de YouTube" }
        : undefined,
    ),
    Schema.makeFilter((recurso) =>
      (recurso.tipo === "video") === (recurso.proveedorVideo !== null)
        ? undefined
        : {
            path: ["proveedorVideo"],
            issue: "solo un video tiene proveedor, y todo video lo tiene",
          },
    ),
  ),
);

export const CursoLeccion = Schema.Struct({
  orden: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  titulo: Schema.NonEmptyString,
  contenidoId: Id,
  obligatoria: Schema.Boolean,
});

export const CriterioFinalizacion = Schema.Literals([
  "todas_las_lecciones",
  "lecciones_y_evaluacion",
]);

/** A micro-course: an ordered list of lessons that point to published content. */
export const CuerpoCurso = Schema.Struct({
  tipo: Schema.Literal("curso"),
  objetivoAprendizaje: Schema.NonEmptyString,
  criterioFinalizacion: CriterioFinalizacion,
  lecciones: Schema.Array(CursoLeccion).pipe(Schema.check(Schema.isMaxLength(MAX_LECCIONES_CURSO))),
  pesoPin: Schema.NullOr(Schema.Number.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)))),
}).pipe(
  Schema.check(
    Schema.makeFilter((curso) => {
      const ordenes = curso.lecciones.map((leccion) => leccion.orden);
      return new Set(ordenes).size === ordenes.length
        ? undefined
        : { path: ["lecciones"], issue: "dos lecciones tienen el mismo orden" };
    }),
  ),
);

export const CuerpoContenido = Schema.Union([
  CuerpoProtocolo,
  CuerpoCaso,
  CuerpoTarjeta,
  CuerpoRecurso,
  CuerpoCurso,
]);
export type CuerpoContenido = typeof CuerpoContenido.Type;

// ---------------------------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------------------------

export const FuenteExterna = Schema.Literals(["RUTA", "AULA"]);

const ContenidoCampos = Schema.Struct({
  id: Id,
  codigo: CodigoContenido,
  version: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
  estado: EstadoContenido,
  titulo: Schema.NonEmptyString,
  descripcion: Schema.String,
  clasificacion: Clasificacion,
  cuerpo: CuerpoContenido,
  fuenteRef: Cita,
  duracionMin: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  horasEquivalentes: Schema.NullOr(
    Schema.Number.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  ),
  autorId: Id,
  revisorId: Schema.NullOr(Id),
  revisarAntesDe: Schema.NullOr(Fecha),
  fuenteExterna: FuenteExterna,
  idExterno: Schema.NullOr(Schema.NonEmptyString),
  actualizadoEn: Instante,
}).pipe(
  Schema.check(
    Schema.makeFilter((contenido) =>
      contenido.revisorId !== null && contenido.revisorId === contenido.autorId
        ? { path: ["revisorId"], issue: "quien revisa no puede ser quien creó el contenido" }
        : undefined,
    ),
    Schema.makeFilter((contenido) => {
      const cantidad = contenido.clasificacion.competencias.length;
      return contenido.cuerpo.tipo === "tarjeta" && (cantidad < 1 || cantidad > 3)
        ? {
            path: ["clasificacion", "competencias"],
            issue: "una tarjeta tiene de 1 a 3 competencias",
          }
        : undefined;
    }),
    Schema.makeFilter((contenido) =>
      contenido.cuerpo.tipo === "curso" && contenido.duracionMin > MAX_DURACION_CURSO_MIN
        ? { path: ["duracionMin"], issue: "un microcurso dura 2 horas o menos" }
        : undefined,
    ),
  ),
);

/**
 * One version of a piece of content. Its kind is the kind of its body, so the two cannot
 * disagree. Publishing a new version never deletes the previous one.
 */
export class Contenido extends Schema.Class<Contenido>("Contenido")(ContenidoCampos) {
  get tipo(): TipoContenido {
    return this.cuerpo.tipo;
  }
}

/** A published protocol with its published practice cases, as `GET /catalogo/protocolos/{codigo}` returns it. */
export class ProtocoloConCasos extends Schema.Class<ProtocoloConCasos>("ProtocoloConCasos")({
  protocolo: Contenido,
  casos: Schema.Array(Contenido),
}) {}

/** One lesson of a course with the caregiver's progress on it. */
export class LeccionConAvance extends Schema.Class<LeccionConAvance>("LeccionConAvance")({
  orden: Schema.Int,
  titulo: Schema.NonEmptyString,
  contenido: Contenido,
  porcentaje: Schema.Int,
  completada: Schema.Boolean,
}) {}

/** A published micro-course as the caregiver sees it (`GET /cursos/{id}`). */
export class CursoConAvance extends Schema.Class<CursoConAvance>("CursoConAvance")({
  curso: Contenido,
  lecciones: Schema.Array(LeccionConAvance),
  porcentaje: Schema.Int,
  completado: Schema.Boolean,
}) {}

/**
 * The embeddable player URL of a YouTube video (decision D2), always on youtube-nocookie.com.
 * Accepts watch, short and embed links; anything else is not a YouTube video.
 */
export const urlYouTube = (url: string): string | undefined => {
  const coincidencia =
    /^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|(?:youtube|youtube-nocookie)\.com\/embed\/)([\w-]{11})(?:[?&#].*)?$/u.exec(
      url,
    );
  return coincidencia?.[1] === undefined
    ? undefined
    : `https://www.youtube-nocookie.com/embed/${coincidencia[1]}`;
};
