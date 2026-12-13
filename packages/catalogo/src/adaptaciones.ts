import {
  AdaptacionNoEncontrada,
  AdaptacionSesion,
  type Contenido,
  ContenidoNoEncontrado,
  DatosAdaptacion,
  type Entidad,
  MIME_POR_FORMATO,
  MaterialNoPersonalizable,
  SesionNoEncontrada,
  type UsuarioCatalogo,
  esMaterialPersonalizable,
  mimeDeExportacion,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { AlmacenArchivos } from "./almacen.ts";
import { ContenidoRepo } from "./contenido-repo.ts";
import { extraerTextoArchivo, generarPdfAdaptado, generarPptxAdaptado } from "./documentos.ts";
import { LiderServicio } from "./lider.ts";

const INSTANTE = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

const DOCUMENTO_ADAPTACION = `jsonb_build_object(
  'id', a.id,
  'sesionId', a.sesion_id,
  'contenidoId', a.contenido_id,
  'entidad', a.entidad_codigo,
  'formatoExportacion', a.formato_exportacion,
  'tituloAdaptado', a.titulo_adaptado,
  'resumenContextual', a.resumen_contextual,
  'ejemplosEntidad', a.ejemplos_entidad,
  'notasPracticas', a.notas_practicas,
  'diapositivas', a.diapositivas,
  'fuenteOficial', a.fuente_oficial,
  'origen', a.origen,
  'mime', a.mime,
  'tamanoBytes', a.tamano_bytes,
  'paginas', a.paginas,
  'creadaEn', to_char(a.creada_en AT TIME ZONE 'UTC', ${INSTANTE})
)`;

const FilaAdaptacion = Schema.Struct({ adaptacion: AdaptacionSesion });

const FilaAdaptacionConRuta = Schema.Struct({
  adaptacion: AdaptacionSesion,
  blobPath: Schema.NonEmptyString,
});

export interface ContextoPersonalizacion {
  readonly contenido: Contenido;
  readonly entidad: Entidad;
  readonly extractoOriginal: string;
}

export interface DescargaAdaptacion {
  readonly bytes: Uint8Array;
  readonly mime: string;
  readonly nombreArchivo: string;
}

const nombreSeguroArchivo = (titulo: string, entidad: string, formato: "pdf" | "pptx") => {
  const base = titulo
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 60);
  return `${entidad.toLowerCase()}-${base === "" ? "material-adaptado" : base}.${formato}`;
};

/** Lists all persisted personalized adaptations attached to a session. */
export const listarAdaptacionesDeSesion = (sesionId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const filas = yield* sql`
      SELECT ${sql.literal(DOCUMENTO_ADAPTACION)} AS adaptacion
      FROM catalogo.adaptacion_sesion a
      WHERE a.sesion_id = ${sesionId}
      ORDER BY a.creada_en`;
    const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaAdaptacion))(filas);
    return decodificadas.map((fila) => fila.adaptacion);
  });

/**
 * Generates, stores and serves entity-personalized versions of catalog documents and presentations
 * (PDF, PPTX, DOCX). Original catalog binaries and official sources stay untouched (rule 3).
 */
export const crearAdaptaciones = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const almacen = yield* AlmacenArchivos;
  const lider = yield* LiderServicio;
  const conSql = <A, E>(efecto: Effect.Effect<A, E, SqlClient.SqlClient>) =>
    Effect.provideService(efecto, SqlClient.SqlClient, sql);

  const archivoOriginalDe = (contenidoId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql<{ readonly blobPath: string; readonly mime: string }>`
        SELECT blob_path, mime FROM catalogo.archivo
        WHERE contenido_id = ${contenidoId} AND rol = 'original' AND estado = 'listo'
        ORDER BY creado_en DESC LIMIT 1`;
      const fila = filas[0];
      if (fila === undefined) {
        return Option.none<{ readonly bytes: Uint8Array; readonly mime: string }>();
      }
      const bytes = yield* almacen.leer(fila.blobPath).pipe(Effect.option);
      return Option.map(bytes, (contenidoBytes) => ({
        bytes: contenidoBytes,
        mime: fila.mime,
      }));
    });

  /** Verifies the content is published, enabled for leaders and is a document/presentation. */
  const verificarContenidoPersonalizable = (contenidoId: string) =>
    Effect.gen(function* () {
      const contenido = yield* repo.obtenerPublicado(contenidoId);
      const habilitado = yield* sql`
        SELECT 1 FROM catalogo.contenido_lider WHERE contenido_id = ${contenidoId}`;
      if (habilitado.length === 0) {
        return yield* new ContenidoNoEncontrado({ id: contenidoId });
      }
      if (!esMaterialPersonalizable(contenido)) {
        return yield* new MaterialNoPersonalizable({
          motivo:
            "Solo se pueden personalizar materiales de tipo documento o presentación (PDF, PPTX, DOCX)",
        });
      }
      return contenido;
    });

  /** Loads entity profile, catalog content and extracted text from the uploaded file, if any. */
  const contextoParaPersonalizar = (contenidoId: string, entidadCodigo: string) =>
    Effect.gen(function* () {
      const contenido = yield* verificarContenidoPersonalizable(contenidoId);
      const entidad = yield* lider.entidad(entidadCodigo);
      const original = yield* archivoOriginalDe(contenidoId);
      const extractoOriginal = Option.isSome(original)
        ? extraerTextoArchivo(original.value.bytes, original.value.mime)
        : "";
      return { contenido, entidad, extractoOriginal } satisfies ContextoPersonalizacion;
    });

  const generarArchivo = (
    datos: DatosAdaptacion,
    fuenteOficial: string,
    entidad: Entidad,
    originalPdfBytes?: Uint8Array,
  ) =>
    datos.formatoExportacion === "pptx"
      ? generarPptxAdaptado({ datos, fuenteOficial, entidad })
      : generarPdfAdaptado({ datos, fuenteOficial, entidad, originalPdfBytes });

  /**
   * Generates the real PDF or PPTX for one material of a leader's session, saves the binary in
   * Blob Storage (`material/adaptaciones/...`) and persists the structured adaptation in Postgres.
   */
  const guardarParaSesion = (
    sesionId: string,
    datos: DatosAdaptacion,
    usuario: UsuarioCatalogo,
    entidadCodigo: string,
  ) =>
    Effect.gen(function* () {
      const sesiones = yield* sql<{ readonly entidadCodigo: string | null }>`
        SELECT entidad_codigo FROM catalogo.sesion WHERE id = ${sesionId}`;
      const filaSesion = sesiones[0];
      if (filaSesion === undefined || filaSesion.entidadCodigo !== entidadCodigo) {
        return yield* new SesionNoEncontrada({ id: sesionId });
      }
      const enlace = yield* sql`
        SELECT 1 FROM catalogo.sesion_contenido
        WHERE sesion_id = ${sesionId} AND contenido_id = ${datos.contenidoId}`;
      if (enlace.length === 0) {
        return yield* new MaterialNoPersonalizable({
          motivo: "El material elegido no hace parte de esta sesión",
        });
      }
      const contenido = yield* verificarContenidoPersonalizable(datos.contenidoId);
      const entidad = yield* lider.entidad(entidadCodigo);
      const original = yield* archivoOriginalDe(datos.contenidoId);
      const originalPdfBytes =
        Option.isSome(original) && original.value.mime === MIME_POR_FORMATO.pdf
          ? original.value.bytes
          : undefined;

      const generado = yield* generarArchivo(
        datos,
        contenido.fuenteRef,
        entidad,
        originalPdfBytes,
      ).pipe(Effect.orDie);

      const mime = mimeDeExportacion(datos.formatoExportacion);
      const ruta = `material/adaptaciones/${entidadCodigo}/${sesionId}/${datos.contenidoId}.${datos.formatoExportacion}`;
      yield* almacen.guardar(ruta, generado.bytes, mime);

      const id = crypto.randomUUID();
      const [insertada] = yield* sql<{ readonly id: string }>`
        INSERT INTO catalogo.adaptacion_sesion (
          id, sesion_id, contenido_id, entidad_codigo, formato_exportacion, titulo_adaptado,
          resumen_contextual, ejemplos_entidad, notas_practicas, diapositivas, fuente_oficial,
          origen, blob_path, mime, tamano_bytes, paginas, creada_por
        )
        VALUES (
          ${id}, ${sesionId}, ${datos.contenidoId}, ${entidadCodigo}, ${datos.formatoExportacion},
          ${datos.tituloAdaptado}, ${datos.resumenContextual},
          ${JSON.stringify(datos.ejemplosEntidad)}::jsonb,
          ${JSON.stringify(datos.notasPracticas)}::jsonb,
          ${JSON.stringify(datos.diapositivas)}::jsonb, ${contenido.fuenteRef}, ${datos.origen},
          ${ruta}, ${mime}, ${generado.bytes.length}, ${generado.paginas}, ${usuario.id}
        )
        ON CONFLICT (sesion_id, contenido_id) DO UPDATE SET
          formato_exportacion = EXCLUDED.formato_exportacion,
          titulo_adaptado = EXCLUDED.titulo_adaptado,
          resumen_contextual = EXCLUDED.resumen_contextual,
          ejemplos_entidad = EXCLUDED.ejemplos_entidad,
          notas_practicas = EXCLUDED.notas_practicas,
          diapositivas = EXCLUDED.diapositivas,
          fuente_oficial = EXCLUDED.fuente_oficial,
          origen = EXCLUDED.origen,
          blob_path = EXCLUDED.blob_path,
          mime = EXCLUDED.mime,
          tamano_bytes = EXCLUDED.tamano_bytes,
          paginas = EXCLUDED.paginas,
          creada_por = EXCLUDED.creada_por,
          creada_en = now()
        RETURNING id`;
      const guardadaId = insertada?.id ?? id;
      const filas = yield* sql`
        SELECT ${sql.literal(DOCUMENTO_ADAPTACION)} AS adaptacion
        FROM catalogo.adaptacion_sesion a
        WHERE a.id = ${guardadaId}`;
      const [guardada] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaAdaptacion))(filas);
      if (guardada === undefined) {
        return yield* Effect.die(new Error("La adaptación no quedó guardada"));
      }
      return guardada.adaptacion;
    });

  const listarPorSesion = (sesionId: string) => conSql(listarAdaptacionesDeSesion(sesionId));

  /**
   * Returns the downloadable PDF or PPTX binary for an adaptation. Only the EHS team or a member
   * of the adaptation's entity may download it. If local memory storage was restarted, rebuilds the
   * file deterministically from the persisted adaptation record so downloads keep working.
   */
  const descargar = (adaptacionId: string, entidadUsuario: string | null, esEquipo: boolean) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT ${sql.literal(DOCUMENTO_ADAPTACION)} AS adaptacion, a.blob_path
        FROM catalogo.adaptacion_sesion a
        WHERE a.id = ${adaptacionId}`;
      const [fila] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaAdaptacionConRuta))(filas);
      if (fila === undefined) {
        return yield* new AdaptacionNoEncontrada({ id: adaptacionId });
      }
      const { adaptacion, blobPath } = fila;
      if (!esEquipo && adaptacion.entidad !== entidadUsuario) {
        return yield* new AdaptacionNoEncontrada({ id: adaptacionId });
      }
      const almacenado = yield* almacen.leer(blobPath).pipe(Effect.option);
      const bytes = Option.isSome(almacenado)
        ? almacenado.value
        : yield* Effect.gen(function* () {
            const entidad = yield* lider.entidad(adaptacion.entidad);
            const original = yield* archivoOriginalDe(adaptacion.contenidoId);
            const originalPdfBytes =
              Option.isSome(original) && original.value.mime === MIME_POR_FORMATO.pdf
                ? original.value.bytes
                : undefined;
            const datos = new DatosAdaptacion({
              contenidoId: adaptacion.contenidoId,
              formatoExportacion: adaptacion.formatoExportacion,
              tituloAdaptado: adaptacion.tituloAdaptado,
              resumenContextual: adaptacion.resumenContextual,
              ejemplosEntidad: adaptacion.ejemplosEntidad,
              notasPracticas: adaptacion.notasPracticas,
              diapositivas: adaptacion.diapositivas,
              origen: adaptacion.origen,
            });
            const regenerado = yield* generarArchivo(
              datos,
              adaptacion.fuenteOficial,
              entidad,
              originalPdfBytes,
            ).pipe(Effect.orDie);
            yield* almacen.guardar(blobPath, regenerado.bytes, adaptacion.mime);
            return regenerado.bytes;
          }).pipe(Effect.catchTag("SinEntidad", Effect.die));

      return {
        bytes,
        mime: adaptacion.mime,
        nombreArchivo: nombreSeguroArchivo(
          adaptacion.tituloAdaptado,
          adaptacion.entidad,
          adaptacion.formatoExportacion,
        ),
      } satisfies DescargaAdaptacion;
    });

  return { contextoParaPersonalizar, guardarParaSesion, listarPorSesion, descargar };
});

export class AdaptacionesServicio extends Context.Service<
  AdaptacionesServicio,
  Effect.Success<typeof crearAdaptaciones>
>()("@govtech/catalogo/AdaptacionesServicio") {}

export const AdaptacionesServicioLive = Layer.effect(AdaptacionesServicio, crearAdaptaciones);
