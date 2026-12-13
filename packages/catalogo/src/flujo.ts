import {
  type AccionRevision,
  BorradorExistente,
  Contenido,
  ContenidoPublicado,
  ContenidoRetirado,
  DatosContenido,
  EstadoArchivo,
  RolArchivo,
  type EstadoContenido,
  ItemChequeo,
  ListaDeChequeoIncompleta,
  NoEsElAutor,
  ProtocoloActualizado,
  RevisionContenido,
  RolNoAutorizado,
  TransicionNoPermitida,
  type RolCatalogo,
  UsuarioCatalogo,
  siguienteEstado,
  verificarListaDeChequeo,
  verificarRevisor,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { ContenidoRepo } from "./contenido-repo.ts";
import { TEMAS } from "./maestros.ts";
import { encolarEvento } from "./outbox.ts";
import { listarPermisos } from "./permiso-repo.ts";

const FilaVersion = Schema.Struct({
  version: Schema.Number,
  estado: Schema.String,
  id: Schema.String,
});
const FilaRevision = Schema.Struct({ revision: RevisionContenido });

const codificarContenido = Schema.encodeSync(Contenido);
const decodificarContenido = Schema.decodeUnknownSync(Contenido);
const codificarChequeo = Schema.encodeSync(Schema.Array(ItemChequeo));

/** The catalog itself, for automatic actions such as retiring material whose permit expired. */
export const USUARIO_SISTEMA = new UsuarioCatalogo({
  id: "5157e000-0000-4000-8000-000000000000",
  roles: ["revisor"],
});

const hoy = () => new Date().toISOString().slice(0, 10);
const ahora = () => new Date().toISOString();

const exigirRol = (usuario: UsuarioCatalogo, rol: RolCatalogo) =>
  usuario.roles.includes(rol)
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: rol }));

const desdeResultado = <A, E>(resultado: Result.Result<A, E>) =>
  Result.isSuccess(resultado) ? Effect.succeed(resultado.success) : Effect.fail(resultado.failure);

/**
 * Registration and approval of catalog content (scope §3.7): drafts, checklist, review, publish and
 * retire, with an insert-only history. Every action runs in one transaction and locks the content
 * row, so two reviewers cannot publish the same version twice.
 */
export const crearFlujo = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const conSql = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
    Effect.provideService(efecto, SqlClient.SqlClient, sql);
  const encolar = (evento: Parameters<typeof encolarEvento>[0]) => conSql(encolarEvento(evento));

  const bloquear = (id: string) =>
    Effect.gen(function* () {
      yield* sql`SELECT 1 FROM catalogo.contenido WHERE id = ${id} FOR UPDATE`;
      return yield* repo.obtener(id);
    });

  const registrar = (
    contenido: Contenido,
    accion: AccionRevision,
    usuario: UsuarioCatalogo,
    comentario: string | null,
    checklist: ReadonlyArray<ItemChequeo> | null,
  ) =>
    sql`
      INSERT INTO catalogo.revision_contenido (id, contenido_id, version, accion, usuario_id, comentario, checklist)
      VALUES (${crypto.randomUUID()}, ${contenido.id}, ${contenido.version}, ${accion}, ${usuario.id},
              ${comentario}, ${JSON.stringify(codificarChequeo(checklist ?? []))}::jsonb)`;

  const conEstado = (contenido: Contenido, estado: EstadoContenido, revisorId: string | null) =>
    decodificarContenido({
      ...codificarContenido(contenido),
      estado,
      revisorId,
      actualizadoEn: ahora(),
    });

  const chequear = (contenido: Contenido) =>
    Effect.gen(function* () {
      const permisos = yield* conSql(listarPermisos(contenido.id));
      const archivos = yield* sql<{ readonly rol: string; readonly estado: string }>`
        SELECT rol, estado FROM catalogo.archivo WHERE contenido_id = ${contenido.id}`;
      const decodificados = yield* Schema.decodeUnknownEffect(
        Schema.Array(Schema.Struct({ rol: RolArchivo, estado: EstadoArchivo })),
      )(archivos);
      const lecciones = contenido.cuerpo.tipo === "curso" ? contenido.cuerpo.lecciones : [];
      const estados = yield* Effect.forEach(lecciones, (leccion) =>
        repo.obtener(leccion.contenidoId).pipe(
          Effect.map((item) => item.estado),
          Effect.catchTag("ContenidoNoEncontrado", () => Effect.succeed("borrador" as const)),
        ),
      );
      return verificarListaDeChequeo(contenido, permisos, hoy(), decodificados, estados);
    });

  const exigirChequeo = (contenido: Contenido) =>
    Effect.gen(function* () {
      const resultado = yield* chequear(contenido);
      const [primero, ...resto] = resultado.faltantes;
      if (primero !== undefined) {
        return yield* new ListaDeChequeoIncompleta({ faltantes: [primero, ...resto] });
      }
      return resultado;
    });

  /** Creates a draft. If the code is already published, the draft is its next version. */
  const crear = (datos: DatosContenido, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "autor");
        const filas = yield* sql`
          SELECT id, version, estado FROM catalogo.contenido
          WHERE codigo = ${datos.codigo} ORDER BY version DESC FOR UPDATE`;
        const versiones = yield* Schema.decodeUnknownEffect(Schema.Array(FilaVersion))(filas);
        const abierta = versiones.find(
          (fila) => fila.estado === "borrador" || fila.estado === "revision",
        );
        if (abierta !== undefined) {
          return yield* new BorradorExistente({ codigo: datos.codigo, contenidoId: abierta.id });
        }
        const version = (versiones[0]?.version ?? 0) + 1;
        const contenido = yield* Schema.decodeUnknownEffect(Contenido)({
          ...Schema.encodeSync(DatosContenido)(datos),
          id: crypto.randomUUID(),
          version,
          estado: "borrador",
          autorId: usuario.id,
          revisorId: null,
          fuenteExterna: "RUTA",
          idExterno: null,
          actualizadoEn: ahora(),
        });
        yield* repo.insertar(contenido);
        if (version > 1) {
          yield* registrar(contenido, "nueva_version", usuario, null, null);
        }
        return contenido;
      }),
    );

  /** Replaces the fields of a draft. Only its author can do it, and the code cannot change. */
  const editar = (id: string, datos: DatosContenido, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const actual = yield* bloquear(id);
        if (actual.autorId !== usuario.id) {
          return yield* new NoEsElAutor({ contenidoId: id });
        }
        if (actual.estado !== "borrador") {
          // Only drafts are editable; the closest action of the flow is sending to review.
          return yield* new TransicionNoPermitida({
            estado: actual.estado,
            accion: "enviar_revision",
          });
        }
        const editado = yield* Schema.decodeUnknownEffect(Contenido)({
          ...Schema.encodeSync(Contenido)(actual),
          ...Schema.encodeSync(DatosContenido)(datos),
          codigo: actual.codigo,
          actualizadoEn: ahora(),
        });
        yield* repo.reemplazar(editado);
        return editado;
      }),
    );

  const enviarARevision = (id: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const actual = yield* bloquear(id);
        if (actual.autorId !== usuario.id) {
          return yield* new NoEsElAutor({ contenidoId: id });
        }
        const estado = yield* desdeResultado(siguienteEstado(actual.estado, "enviar_revision"));
        const chequeo = yield* exigirChequeo(actual);
        const enviado = conEstado(actual, estado, null);
        yield* repo.reemplazar(enviado);
        yield* registrar(enviado, "enviar_revision", usuario, null, chequeo.items);
        return enviado;
      }),
    );

  const devolver = (id: string, comentario: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "revisor");
        const actual = yield* bloquear(id);
        yield* desdeResultado(verificarRevisor(actual, usuario.id));
        const estado = yield* desdeResultado(siguienteEstado(actual.estado, "devolver"));
        const devuelto = conEstado(actual, estado, null);
        yield* repo.reemplazar(devuelto);
        yield* registrar(devuelto, "devolver", usuario, comentario, null);
        return devuelto;
      }),
    );

  const publicar = (id: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "revisor");
        const actual = yield* bloquear(id);
        yield* desdeResultado(verificarRevisor(actual, usuario.id));
        const estado = yield* desdeResultado(siguienteEstado(actual.estado, "publicar"));
        const chequeo = yield* exigirChequeo(actual);

        const filas = yield* sql`
          UPDATE catalogo.contenido SET estado = 'retirado', actualizado_en = now()
          WHERE codigo = ${actual.codigo} AND estado = 'publicado' AND id <> ${id}
          RETURNING id, version, estado`;
        const anteriores = yield* Schema.decodeUnknownEffect(Schema.Array(FilaVersion))(filas);

        const publicado = conEstado(actual, estado, usuario.id);
        yield* repo.reemplazar(publicado);
        yield* registrar(publicado, "publicar", usuario, null, chequeo.items);

        const eje = TEMAS.find((tema) => tema.codigo === publicado.clasificacion.tema)?.eje;
        if (eje === undefined) {
          // The database only accepts topics of the matrix, so this cannot happen.
          return yield* Effect.die(new Error(`Tema sin eje: ${publicado.clasificacion.tema}`));
        }
        yield* encolar(
          ContenidoPublicado.make({
            contenidoId: publicado.id,
            codigo: publicado.codigo,
            tipo: publicado.tipo,
            version: publicado.version,
            eje,
            tema: publicado.clasificacion.tema,
            subtemaId: publicado.clasificacion.subtemaId,
            ciclo: publicado.clasificacion.ciclo,
            competencias: publicado.clasificacion.competencias.map((item) => item.competencia),
          }),
        );
        const [anterior] = anteriores;
        if (anterior !== undefined && publicado.tipo === "protocolo") {
          yield* encolar(
            ProtocoloActualizado.make({
              codigo: publicado.codigo,
              versionAnterior: anterior.version,
              versionNueva: publicado.version,
              cambioRelevante: true,
            }),
          );
        }
        return publicado;
      }),
    );

  /** Retires a published version: history, event, and its published courses back to review. */
  const retirarPublicado = (actual: Contenido, motivo: string, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      const estado = yield* desdeResultado(siguienteEstado(actual.estado, "retirar"));
      const retirado = conEstado(actual, estado, actual.revisorId);
      yield* repo.reemplazar(retirado);
      yield* registrar(retirado, "retirar", usuario, motivo, null);
      yield* encolar(
        ContenidoRetirado.make({ contenidoId: retirado.id, codigo: retirado.codigo, motivo }),
      );

      const filas = yield* sql`
        SELECT DISTINCT c.id FROM catalogo.curso_leccion l
        JOIN catalogo.contenido c ON c.id = l.curso_id
        WHERE l.contenido_id = ${actual.id} AND c.estado = 'publicado'`;
      const cursos = yield* Schema.decodeUnknownEffect(
        Schema.Array(Schema.Struct({ id: Schema.String })),
      )(filas);
      for (const curso of cursos) {
        const enCurso = yield* bloquear(curso.id);
        const enRevision = conEstado(enCurso, "revision", null);
        yield* repo.reemplazar(enRevision);
        yield* registrar(
          enRevision,
          "devolver",
          usuario,
          `Una lección se retiró (${retirado.codigo}): revisar el curso`,
          null,
        );
      }
      return retirado;
    });

  /**
   * Retires published content. Published courses that use it as a lesson go back to review, so the
   * app never shows a course with a missing lesson.
   */
  const retirar = (id: string, motivo: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* exigirRol(usuario, "revisor");
        const actual = yield* bloquear(id);
        return yield* retirarPublicado(actual, motivo, usuario);
      }),
    );

  /**
   * Retires published material whose last current permit expired or was revoked (scope §3.8). Acts
   * as the system; does nothing if the content is not published. Returns whether it retired it.
   */
  const retirarPorPermiso = (id: string, motivo: string) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const actual = yield* bloquear(id);
        if (actual.estado !== "publicado") {
          return false;
        }
        // Published content can always be retired, so the flow cannot refuse here.
        yield* retirarPublicado(actual, motivo, USUARIO_SISTEMA).pipe(
          Effect.catchTag("TransicionNoPermitida", Effect.die),
        );
        return true;
      }),
    );

  const historial = (id: string) =>
    Effect.gen(function* () {
      yield* repo.obtener(id);
      const filas = yield* sql`
        SELECT jsonb_build_object(
          'id', r.id, 'contenidoId', r.contenido_id, 'version', r.version, 'accion', r.accion,
          'usuarioId', r.usuario_id, 'comentario', r.comentario,
          'fecha', to_char(r.fecha AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        ) AS revision
        FROM catalogo.revision_contenido r
        WHERE r.contenido_id = ${id}
        ORDER BY r.fecha, r.id`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaRevision))(filas);
      return decodificadas.map((fila) => fila.revision);
    });

  const listaDeChequeo = (id: string) => Effect.flatMap(repo.obtener(id), chequear);

  return {
    crear,
    editar,
    enviarARevision,
    devolver,
    publicar,
    retirar,
    retirarPorPermiso,
    historial,
    listaDeChequeo,
  };
});

export class FlujoContenido extends Context.Service<
  FlujoContenido,
  Effect.Success<typeof crearFlujo>
>()("@govtech/catalogo/FlujoContenido") {}

export const FlujoContenidoLive = Layer.effect(FlujoContenido, crearFlujo);
