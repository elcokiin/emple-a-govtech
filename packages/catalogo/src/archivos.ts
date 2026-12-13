import {
  Archivo,
  ArchivoProcesado,
  CargaAutorizada,
  type Contenido,
  ContenidoNoEncontrado,
  EvidenciaInvalida,
  FORMATOS_POR_TIPO,
  LIMITE_BYTES,
  MIME_POR_FORMATO,
  MaterialParaVer,
  NoEsElAutor,
  type SolicitudCarga,
  TipoRecurso,
  TransicionNoPermitida,
  type UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { AlmacenArchivos } from "./almacen.ts";
import { ContenidoRepo } from "./contenido-repo.ts";
import { encolarEvento } from "./outbox.ts";

/** First bytes of each format, so a renamed file cannot pass for another type. */
const coincideFirma = (bytes: Uint8Array, mime: string): boolean => {
  const empieza = (...valores: ReadonlyArray<number>) =>
    valores.every((valor, indice) => bytes[indice] === valor);
  const en = (posicion: number, texto: string) =>
    Array.from(texto).every((letra, indice) => bytes[posicion + indice] === letra.charCodeAt(0));
  switch (mime) {
    case MIME_POR_FORMATO.pdf:
      return en(0, "%PDF");
    case MIME_POR_FORMATO.png:
      return empieza(0x89, 0x50, 0x4e, 0x47);
    case MIME_POR_FORMATO.jpg:
      return empieza(0xff, 0xd8, 0xff);
    case MIME_POR_FORMATO.webp:
      return en(0, "RIFF") && en(8, "WEBP");
    case MIME_POR_FORMATO.pptx:
    case MIME_POR_FORMATO.docx:
      return empieza(0x50, 0x4b, 0x03, 0x04);
    case MIME_POR_FORMATO.ppt:
      return empieza(0xd0, 0xcf, 0x11, 0xe0);
    case MIME_POR_FORMATO.mp3:
      return en(0, "ID3") || empieza(0xff, 0xfb) || empieza(0xff, 0xf3);
    case MIME_POR_FORMATO.mp4:
    case MIME_POR_FORMATO.m4a:
      return en(4, "ftyp");
    default:
      return false;
  }
};

/** Pages of a PDF, counting page objects. Enough to show "12 páginas"; not a PDF parser. */
const paginasPdf = (bytes: Uint8Array): number | null => {
  const texto = new TextDecoder("latin1").decode(bytes);
  const paginas = texto.match(/\/Type\s*\/Page(?![a-zA-Z])/gu)?.length ?? 0;
  return paginas > 0 ? paginas : null;
};

const sha256 = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.promise(async () =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  );

const esTipoRecurso = Schema.is(TipoRecurso);

/** MIME types the material kind accepts as a file. Manual content has none. */
const mimesAdmitidos = (contenido: Contenido): ReadonlyArray<string> => {
  const tipo = contenido.tipo;
  if (!esTipoRecurso(tipo)) {
    return [];
  }
  const formatos: ReadonlyArray<string> = FORMATOS_POR_TIPO[tipo];
  return Object.entries(MIME_POR_FORMATO)
    .filter(([formato]) => formatos.includes(formato))
    .map(([, mime]) => mime);
};

const limiteDe = (contenido: Contenido): number | null =>
  esTipoRecurso(contenido.tipo) ? LIMITE_BYTES[contenido.tipo] : null;

const FilaArchivo = Schema.Struct({ archivo: Archivo });

const nombreSeguro = (nombre: string) => nombre.replace(/[^\p{L}\p{N}._-]+/gu, "_");

/**
 * Files of teaching material (scope §3.7, §6.8): authorize a direct upload to Blob Storage, then
 * process the file when the author confirms it. Processing runs inside the request for the demo;
 * the scope moves it to a Service Bus worker. Antivirus is Defender for Storage in Azure and is not
 * simulated here; PPT and DOCX keep their original file until the LibreOffice converter exists.
 */
export const crearArchivos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const almacen = yield* AlmacenArchivos;
  const conSql = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
    Effect.provideService(efecto, SqlClient.SqlClient, sql);

  const obtener = (id: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT jsonb_build_object(
          'id', a.id, 'contenidoId', a.contenido_id, 'rol', a.rol, 'blobPath', a.blob_path,
          'mime', a.mime, 'tamanoBytes', a.tamano_bytes, 'sha256', a.sha256,
          'duracionS', a.duracion_s, 'paginas', a.paginas, 'estado', a.estado,
          'motivoRechazo', a.motivo_rechazo
        ) AS archivo
        FROM catalogo.archivo a WHERE a.id = ${id}`;
      const [fila] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaArchivo))(filas);
      if (fila === undefined) {
        return yield* new ContenidoNoEncontrado({ id });
      }
      return fila.archivo;
    });

  const listar = (contenidoId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql<{ readonly id: string }>`
        SELECT id FROM catalogo.archivo WHERE contenido_id = ${contenidoId} ORDER BY creado_en`;
      return yield* Effect.forEach(filas, (fila) => obtener(fila.id));
    });

  /** Only the author of a draft adds files to it. */
  const borradorDelAutor = (contenidoId: string, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      const contenido = yield* repo.obtener(contenidoId);
      if (contenido.autorId !== usuario.id) {
        return yield* new NoEsElAutor({ contenidoId });
      }
      if (contenido.estado !== "borrador") {
        return yield* new TransicionNoPermitida({
          estado: contenido.estado,
          accion: "enviar_revision",
        });
      }
      return contenido;
    });

  const solicitarCarga = (
    contenidoId: string,
    solicitud: SolicitudCarga,
    usuario: UsuarioCatalogo,
  ) =>
    Effect.gen(function* () {
      const contenido = yield* borradorDelAutor(contenidoId, usuario);
      if (!mimesAdmitidos(contenido).includes(solicitud.mime)) {
        return yield* new EvidenciaInvalida({
          motivo: "Ese tipo de archivo no aplica a este material",
        });
      }
      const limite = limiteDe(contenido);
      if (limite === null || solicitud.tamanoBytes > limite) {
        return yield* new EvidenciaInvalida({
          motivo: "El archivo pasa del tamaño máximo para este material",
        });
      }
      const id = crypto.randomUUID();
      const ruta = `material/${contenidoId}/${id}/${nombreSeguro(solicitud.nombre)}`;
      yield* sql`
        INSERT INTO catalogo.archivo (id, contenido_id, rol, blob_path, mime, tamano_bytes, estado)
        VALUES (${id}, ${contenidoId}, 'original', ${ruta}, ${solicitud.mime}, ${solicitud.tamanoBytes}, 'subido')`;
      const { url, expiraEn } = yield* almacen.urlDeCarga(ruta, solicitud.mime);
      return new CargaAutorizada({ archivo: yield* obtener(id), urlCarga: url, expiraEn });
    });

  /**
   * Processes an uploaded file (scope §6.8): real type, size, SHA-256 and pages. A file that fails
   * is rejected with its reason and deleted; the author can upload it again.
   */
  const confirmar = (archivoId: string, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      const archivo = yield* obtener(archivoId);
      const contenido = yield* borradorDelAutor(archivo.contenidoId, usuario);
      if (archivo.estado !== "subido") {
        return archivo;
      }
      const leido = yield* almacen.leer(archivo.blobPath).pipe(Effect.option);
      const motivo = yield* Effect.sync((): string | null => {
        if (Option.isNone(leido)) {
          return "El archivo no llegó al almacenamiento";
        }
        const bytes = leido.value;
        const limite = limiteDe(contenido);
        if (limite === null || bytes.length > limite) {
          return "El archivo pasa del tamaño máximo para este material";
        }
        if (!coincideFirma(bytes, archivo.mime)) {
          return "El contenido del archivo no corresponde al tipo declarado";
        }
        return null;
      });

      if (motivo !== null || Option.isNone(leido)) {
        yield* sql`
          UPDATE catalogo.archivo SET estado = 'rechazado', motivo_rechazo = ${motivo ?? "Archivo ausente"}
          WHERE id = ${archivoId}`;
        yield* almacen.borrar(archivo.blobPath);
      } else {
        const bytes = new Uint8Array(leido.value);
        const paginas = archivo.mime === MIME_POR_FORMATO.pdf ? paginasPdf(bytes) : null;
        yield* sql`
          UPDATE catalogo.archivo SET
            estado = 'listo', tamano_bytes = ${bytes.length}, sha256 = ${yield* sha256(bytes)},
            paginas = ${paginas}, motivo_rechazo = NULL
          WHERE id = ${archivoId}`;
      }
      const procesado = yield* obtener(archivoId);
      yield* conSql(
        encolarEvento(
          ArchivoProcesado.make({
            archivoId,
            contenidoId: procesado.contenidoId,
            estado: procesado.estado,
            motivoRechazo: procesado.motivoRechazo,
          }),
        ),
      );
      return procesado;
    });

  /** A read-only URL for the original file of published material (scope §5.1, `/contenidos/{id}/ver`). */
  const paraVer = (contenidoId: string) =>
    Effect.gen(function* () {
      const contenido = yield* repo.obtenerPublicado(contenidoId);
      const archivos = yield* listar(contenido.id);
      const original = archivos.find(
        (archivo) => archivo.rol === "original" && archivo.estado === "listo",
      );
      if (original === undefined) {
        return yield* new ContenidoNoEncontrado({ id: contenidoId });
      }
      const { url, expiraEn } = yield* almacen.urlDeLectura(original.blobPath);
      return new MaterialParaVer({
        archivoId: original.id,
        mime: original.mime,
        paginas: original.paginas,
        url,
        expiraEn,
      });
    });

  return { solicitarCarga, confirmar, listar, paraVer, obtener };
});

export class ArchivosServicio extends Context.Service<
  ArchivosServicio,
  Effect.Success<typeof crearArchivos>
>()("@govtech/catalogo/ArchivosServicio") {}

export const ArchivosServicioLive = Layer.effect(ArchivosServicio, crearArchivos);
