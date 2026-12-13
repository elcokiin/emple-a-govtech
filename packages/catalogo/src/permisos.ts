import {
  Archivo,
  ContenidoNoEncontrado,
  type Contenido,
  EvidenciaDescargada,
  EvidenciaInvalida,
  MAX_BYTES_EVIDENCIA,
  type MimeEvidencia,
  type NuevaEvidencia,
  type NuevoPermiso,
  PermisoConEstado,
  PermisoInvalido,
  PermisoNoEncontrado,
  PermisoPorVencer,
  PermisoUso,
  ResumenVencimientos,
  RolNoAutorizado,
  type RolCatalogo,
  TITULAR_PROTEGIDO,
  type UsuarioCatalogo,
  estadoPermiso,
  permiteUso,
  versionesActuales,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { AlmacenArchivos } from "./almacen.ts";
import { Cifrado, type CifradoFallido } from "./cifrado.ts";
import { ContenidoRepo } from "./contenido-repo.ts";
import { FlujoContenido } from "./flujo.ts";
import { encolarEvento } from "./outbox.ts";
import { listarPermisos } from "./permiso-repo.ts";

const hoy = () => new Date().toISOString().slice(0, 10);

const exigirRol = (usuario: UsuarioCatalogo, rol: RolCatalogo) =>
  usuario.roles.includes(rol)
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: rol }));

/** Teaching material needs a usage permit; Manual protocols, cases, cards and courses do not. */
const esMaterial = (contenido: Pick<Contenido, "tipo">) =>
  !["protocolo", "caso", "tarjeta", "curso"].includes(contenido.tipo);

/** First bytes of each accepted evidence type, so a renamed file cannot pass for a PDF. */
const FIRMAS = {
  "application/pdf": [0x25, 0x50, 0x44, 0x46],
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/jpeg": [0xff, 0xd8, 0xff],
} satisfies { readonly [Mime in MimeEvidencia]: ReadonlyArray<number> };

const coincideFirma = (bytes: Uint8Array, mime: MimeEvidencia) =>
  FIRMAS[mime].every((valor, indice) => bytes[indice] === valor);

const sha256 = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.promise(async () =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  );

const decodificarBase64 = (texto: string) =>
  Effect.try({
    try: (): Uint8Array<ArrayBuffer> =>
      Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0)),
    catch: () => new EvidenciaInvalida({ motivo: "El archivo no está en base64 válido" }),
  });

const aBase64 = (bytes: Uint8Array) => {
  let texto = "";
  for (const byte of bytes) {
    texto += String.fromCharCode(byte);
  }
  return btoa(texto);
};

/** The evidence path keeps the original name at the end, so the download can restore it. */
const rutaEvidencia = (contenidoId: string, archivoId: string, nombre: string) =>
  `evidencias/${contenidoId}/${archivoId}/${nombre.replace(/[^\p{L}\p{N}._-]+/gu, "_")}`;

const FilaArchivo = Schema.Struct({ archivo: Archivo });
const FilaPermisoBase = Schema.Struct({ contenidoId: Schema.String });

const consultaArchivo = (sql: SqlClient.SqlClient, id: string) => sql`
  SELECT jsonb_build_object(
    'id', a.id, 'contenidoId', a.contenido_id, 'rol', a.rol, 'blobPath', a.blob_path, 'mime', a.mime,
    'tamanoBytes', a.tamano_bytes, 'sha256', a.sha256, 'duracionS', a.duracion_s,
    'paginas', a.paginas, 'estado', a.estado, 'motivoRechazo', a.motivo_rechazo
  ) AS archivo
  FROM catalogo.archivo a WHERE a.id = ${id}`;

/**
 * Usage permits of teaching material (scope §3.8): evidence, registration, renewal and revocation
 * as new versions, and the daily expiry check. The person who registers a permit uploads the
 * evidence and accepts the declaration (decision D5).
 */
export const crearPermisos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const flujo = yield* FlujoContenido;
  const almacen = yield* AlmacenArchivos;
  const cifrado = yield* Cifrado;
  const conSql = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
    Effect.provideService(efecto, SqlClient.SqlClient, sql);
  /** A failing key is a deployment problem, not something the user can fix: it becomes a 500. */
  const sinFallaDeCifrado = <A>(efecto: Effect.Effect<A, CifradoFallido>) => Effect.orDie(efecto);

  const obtenerArchivo = (id: string) =>
    Effect.gen(function* () {
      const filas = yield* consultaArchivo(sql, id);
      const [fila] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaArchivo))(filas);
      return fila?.archivo;
    });

  /** How a permit is shown to `usuario`: the holder of an image authorization only to who may read it. */
  const presentar = (
    permiso: PermisoUso,
    actuales: ReadonlySet<string>,
    usuario: UsuarioCatalogo,
  ) =>
    Effect.gen(function* () {
      const protegido = permiso.tipo === "autorizacion_imagen";
      const puedeLeer = usuario.roles.includes("revisor") || permiso.registradoPor === usuario.id;
      const titular = !protegido
        ? permiso.titular
        : puedeLeer && cifrado.estaCifrado(permiso.titular)
          ? yield* sinFallaDeCifrado(cifrado.descifrar(permiso.titular))
          : TITULAR_PROTEGIDO;
      return new PermisoConEstado({
        permiso: new PermisoUso({ ...Schema.encodeSync(PermisoUso)(permiso), titular }),
        estado: estadoPermiso(permiso, hoy()),
        actual: actuales.has(permiso.id),
      });
    });

  const listar = (contenidoId: string, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* repo.obtener(contenidoId);
      const permisos = yield* conSql(listarPermisos(contenidoId));
      const actuales = new Set(versionesActuales(permisos).map((permiso) => permiso.id));
      return yield* Effect.forEach(permisos, (permiso) => presentar(permiso, actuales, usuario));
    });

  const subirEvidencia = (contenidoId: string, nueva: NuevaEvidencia, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* exigirRol(usuario, "autor");
      yield* repo.obtener(contenidoId);
      const bytes = yield* decodificarBase64(nueva.contenidoBase64);
      if (bytes.length > MAX_BYTES_EVIDENCIA) {
        return yield* new EvidenciaInvalida({ motivo: "La evidencia pasa de 5 MB" });
      }
      if (!coincideFirma(bytes, nueva.mime)) {
        return yield* new EvidenciaInvalida({
          motivo: "El contenido del archivo no corresponde al tipo declarado",
        });
      }
      const id = crypto.randomUUID();
      const ruta = rutaEvidencia(contenidoId, id, nueva.nombre);
      yield* almacen.guardar(ruta, bytes, nueva.mime);
      yield* sql`
        INSERT INTO catalogo.archivo (id, contenido_id, rol, blob_path, mime, tamano_bytes, sha256, estado)
        VALUES (${id}, ${contenidoId}, 'evidencia', ${ruta}, ${nueva.mime}, ${bytes.length},
                ${yield* sha256(bytes)}, 'listo')`;
      const archivo = yield* obtenerArchivo(id);
      if (archivo === undefined) {
        return yield* new ContenidoNoEncontrado({ id });
      }
      return archivo;
    });

  const descargarEvidencia = (archivoId: string, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      const archivo = yield* obtenerArchivo(archivoId);
      if (archivo === undefined || archivo.rol !== "evidencia") {
        return yield* new ContenidoNoEncontrado({ id: archivoId });
      }
      const contenido = yield* repo.obtener(archivo.contenidoId);
      if (!usuario.roles.includes("revisor") && contenido.autorId !== usuario.id) {
        return yield* new RolNoAutorizado({ rolRequerido: "revisor" });
      }
      const bytes = yield* almacen
        .leer(archivo.blobPath)
        .pipe(Effect.mapError(() => new ContenidoNoEncontrado({ id: archivoId })));
      const mime = Schema.decodeUnknownSync(
        Schema.Literals(["application/pdf", "image/png", "image/jpeg"]),
      )(archivo.mime);
      return new EvidenciaDescargada({
        nombre: archivo.blobPath.split("/").at(-1) ?? "evidencia",
        mime,
        contenidoBase64: aBase64(bytes),
      });
    });

  const registrar = (contenidoId: string, nuevo: NuevoPermiso, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "autor");
        yield* repo.obtener(contenidoId);
        const evidencia = yield* obtenerArchivo(nuevo.evidenciaArchivoId);
        if (
          evidencia === undefined ||
          evidencia.rol !== "evidencia" ||
          evidencia.contenidoId !== contenidoId
        ) {
          return yield* new EvidenciaInvalida({
            motivo: "La evidencia no existe o es de otro contenido",
          });
        }
        const existentes = yield* conSql(listarPermisos(contenidoId));
        const anterior =
          nuevo.reemplazaA === undefined
            ? undefined
            : versionesActuales(existentes).find((permiso) => permiso.id === nuevo.reemplazaA);
        if (nuevo.reemplazaA !== undefined && anterior === undefined) {
          return yield* new PermisoInvalido({
            motivo: "Solo se puede renovar la versión actual de un permiso de este contenido",
          });
        }
        if (anterior !== undefined && anterior.tipo !== nuevo.tipo) {
          return yield* new PermisoInvalido({
            motivo: "La renovación debe ser del mismo tipo de permiso",
          });
        }
        const titular =
          nuevo.tipo === "autorizacion_imagen"
            ? yield* sinFallaDeCifrado(cifrado.cifrar(nuevo.titular))
            : nuevo.titular;
        const id = crypto.randomUUID();
        yield* sql`
          INSERT INTO catalogo.permiso_uso (
            id, contenido_id, version, version_anterior_id, tipo, titular, otorgado_por, alcance,
            licencia_condiciones, evidencia_archivo_id, declaracion_aceptada, otorgado_en,
            vigente_hasta, registrado_por
          ) VALUES (
            ${id}, ${contenidoId}, ${(anterior?.version ?? 0) + 1}, ${anterior?.id ?? null},
            ${nuevo.tipo}, ${titular}, ${nuevo.otorgadoPor}, ${nuevo.alcance},
            ${nuevo.licenciaCondiciones}, ${nuevo.evidenciaArchivoId}, true, ${nuevo.otorgadoEn},
            ${nuevo.vigenteHasta}, ${usuario.id}
          )`;
        const lista = yield* listar(contenidoId, usuario);
        const registrado = lista.find((item) => item.permiso.id === id);
        if (registrado === undefined) {
          return yield* new PermisoNoEncontrado({ id });
        }
        return registrado;
      }),
    );

  /**
   * Revokes the current version of a permit by adding a revoked version. If published material is
   * left without a current permit, it is retired at once.
   */
  const revocar = (permisoId: string, motivo: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "revisor");
        const filas = yield* sql`
          SELECT contenido_id FROM catalogo.permiso_uso WHERE id = ${permisoId}`;
        const [base] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaPermisoBase))(filas);
        if (base === undefined) {
          return yield* new PermisoNoEncontrado({ id: permisoId });
        }
        const permisos = yield* conSql(listarPermisos(base.contenidoId));
        const actual = versionesActuales(permisos).find((permiso) => permiso.id === permisoId);
        if (actual === undefined || actual.revocadoEn !== null) {
          return yield* new PermisoInvalido({
            motivo: "Solo se revoca la versión actual de un permiso que no esté revocado",
          });
        }
        const id = crypto.randomUUID();
        yield* sql`
          INSERT INTO catalogo.permiso_uso
          SELECT ${id}, contenido_id, version + 1, id, tipo, titular, otorgado_por, alcance,
                 licencia_condiciones, evidencia_archivo_id, declaracion_aceptada, otorgado_en,
                 vigente_hasta, now(), ${motivo}, ${usuario.id}, now()
          FROM catalogo.permiso_uso WHERE id = ${permisoId}`;

        const contenido = yield* repo.obtener(base.contenidoId);
        const despues = yield* conSql(listarPermisos(base.contenidoId));
        if (esMaterial(contenido) && !permiteUso(despues, "mostrar", hoy())) {
          yield* flujo.retirarPorPermiso(contenido.id, "Permiso de uso revocado");
        }
        const lista = yield* listar(base.contenidoId, usuario);
        const revocado = lista.find((item) => item.permiso.id === id);
        if (revocado === undefined) {
          return yield* new PermisoNoEncontrado({ id });
        }
        return revocado;
      }),
    );

  /**
   * The daily check (scope §3.8): warns once about each permit that expires within 30 days and
   * retires published material that no longer has a current permit.
   */
  const revisarVencimientos = (fecha: string = hoy()) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT id FROM catalogo.contenido
        WHERE estado = 'publicado'
          AND tipo IN ('video', 'presentacion', 'documento', 'imagen', 'audio', 'enlace')`;
      const materiales = yield* Schema.decodeUnknownEffect(
        Schema.Array(Schema.Struct({ id: Schema.String })),
      )(filas);
      const avisados: Array<string> = [];
      const retirados: Array<string> = [];
      for (const { id } of materiales) {
        const permisos = yield* conSql(listarPermisos(id));
        for (const permiso of versionesActuales(permisos)) {
          if (estadoPermiso(permiso, fecha) !== "por_vencer" || permiso.vigenteHasta === null) {
            continue;
          }
          const yaAvisado = yield* sql<{ readonly n: number }>`
            SELECT count(*)::int AS n FROM catalogo.outbox
            WHERE tipo = 'PermisoPorVencer' AND carga ->> 'permisoId' = ${permiso.id}`;
          if ((yaAvisado[0]?.n ?? 0) === 0) {
            yield* conSql(
              encolarEvento(
                PermisoPorVencer.make({
                  contenidoId: id,
                  permisoId: permiso.id,
                  vigenteHasta: permiso.vigenteHasta,
                }),
              ),
            );
            avisados.push(permiso.id);
          }
        }
        if (!permiteUso(permisos, "mostrar", fecha)) {
          const contenido = yield* repo.obtener(id);
          if (yield* flujo.retirarPorPermiso(id, "Permiso de uso vencido")) {
            retirados.push(contenido.codigo);
          }
        }
      }
      return new ResumenVencimientos({ avisados, retirados });
    });

  return { subirEvidencia, descargarEvidencia, registrar, listar, revocar, revisarVencimientos };
});

export class PermisosServicio extends Context.Service<
  PermisosServicio,
  Effect.Success<typeof crearPermisos>
>()("@govtech/catalogo/PermisosServicio") {}

export const PermisosServicioLive = Layer.effect(PermisosServicio, crearPermisos);
