import {
  AdaptacionesServicio,
  AdaptacionesServicioLive,
  CatarsisServicio,
  CatarsisServicioLive,
  ContenidoRepo,
  ContenidoRepoLive,
  FlujoContenido,
  FlujoContenidoLive,
  MatrizRepo,
  MatrizRepoLive,
  ArchivosServicio,
  ArchivosServicioLive,
  CifradoLive,
  PermisosServicio,
  PermisosServicioLive,
  ProgresoServicio,
  ProgresoServicioLive,
  RutaServicio,
  RutaServicioLive,
  LiderServicio,
  LiderServicioLive,
  SesionesServicio,
  SesionesServicioLive,
  importarSemilla,
} from "@govtech/catalogo";
import { aRolesCatalogo } from "@govtech/domain/auth";
import {
  AsignacionEntidad,
  HabilitacionLider,
  type Inscripcion,
  MIME_POR_FORMATO,
  Participante,
  ResumenEntidad,
  RolNoAutorizado,
  SinEntidad,
  UsuarioCatalogo,
  UsuarioNoIdentificado,
  verificarLenguajeClaro,
} from "@govtech/domain/catalogo";
import { CatalogoApi, UsuarioPrueba } from "@govtech/domain/catalogo/api";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Headers from "effect/http/Headers";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { AuthServicio, type ServicioAuth } from "./auth.ts";
import { Personalizador, PersonalizadorLive } from "./personalizador.ts";
import { Recomendador, RecomendadorLive } from "./recomendador.ts";

/**
 * Database and decoding failures are not part of the contract: they become a 500 and are logged.
 * Only the domain errors the endpoint declares reach the client.
 */
const sinFallasDeInfraestructura = <A, E extends { readonly _tag: string }, R>(
  efecto: Effect.Effect<A, E, R>,
) => efecto.pipe(Effect.catchTags({ SqlError: Effect.die, SchemaError: Effect.die }));

/**
 * Test users of the console when `CATALOGO_USUARIOS_PRUEBA=true` and no Better Auth session is
 * present. Fixed ids, no names. The reviewer is also an author, so the rule "nobody approves what
 * they created" can be exercised.
 */
const USUARIOS_PRUEBA = {
  autor: new UsuarioCatalogo({ id: "c0de0000-0000-4000-8000-00000000a001", roles: ["autor"] }),
  revisor: new UsuarioCatalogo({
    id: "c0de0000-0000-4000-8000-00000000a002",
    roles: ["autor", "revisor"],
  }),
  cuidador: new UsuarioCatalogo({
    id: "c0de0000-0000-4000-8000-00000000c001",
    roles: ["cuidador"],
  }),
} satisfies { readonly [Codigo in typeof UsuarioPrueba.Type]: UsuarioCatalogo };

/** Console settings, read once when the server starts. */
export class ConfigConsola extends Context.Service<
  ConfigConsola,
  { readonly usuariosPrueba: boolean }
>()("@govtech/api/ConfigConsola") {}

/** Test users are on only with `CATALOGO_USUARIOS_PRUEBA=true`; anything else keeps them off. */
export const ConfigConsolaLive = Layer.effect(
  ConfigConsola,
  Config.Boolean("CATALOGO_USUARIOS_PRUEBA").pipe(
    Config.withDefault(false),
    Effect.orElseSucceed(() => false),
    Effect.map((usuariosPrueba) => ConfigConsola.of({ usuariosPrueba })),
  ),
);

/**
 * Identifies the acting user: Better Auth session cookie first, then the test-user header when
 * `CATALOGO_USUARIOS_PRUEBA=true`.
 */
const identificar = (
  auth: ServicioAuth,
  activos: boolean,
  headers: { readonly "x-usuario-prueba"?: typeof UsuarioPrueba.Type },
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const sesion = yield* auth.sesion(request.headers);
    if (Option.isSome(sesion)) {
      return new UsuarioCatalogo({
        id: sesion.value.id,
        roles: aRolesCatalogo(sesion.value.role),
      });
    }
    if (!activos) {
      return yield* new UsuarioNoIdentificado({
        motivo: "La consola necesita inicio de sesión; los usuarios de prueba están apagados",
      });
    }
    const codigo = headers["x-usuario-prueba"];
    if (codigo === undefined) {
      return yield* new UsuarioNoIdentificado({ motivo: "Inicia sesión para continuar" });
    }
    return USUARIOS_PRUEBA[codigo];
  });

const CatalogoLecturaLive = HttpApiBuilder.group(CatalogoApi, "CatalogoLectura", (handlers) =>
  Effect.gen(function* () {
    const matriz = yield* MatrizRepo;
    const contenidos = yield* ContenidoRepo;
    const archivos = yield* ArchivosServicio;
    const progreso = yield* ProgresoServicio;
    return handlers
      .handle("ejes", () => sinFallasDeInfraestructura(matriz.listarArbol))
      .handle("competencias", () => sinFallasDeInfraestructura(matriz.listarCompetencias))
      .handle("contenidos", ({ query }) =>
        sinFallasDeInfraestructura(contenidos.listarPublicados(query)),
      )
      .handle("contenido", ({ params }) =>
        sinFallasDeInfraestructura(contenidos.obtenerPublicado(params.id)),
      )
      .handle("protocolo", ({ params }) =>
        sinFallasDeInfraestructura(contenidos.obtenerProtocolo(params.codigo)),
      )
      .handle("casos", ({ query }) => sinFallasDeInfraestructura(contenidos.listarCasos(query)))
      .handle("verMaterial", ({ params }) =>
        sinFallasDeInfraestructura(archivos.paraVer(params.id)),
      )
      .handle("reglaPin", () => sinFallasDeInfraestructura(progreso.reglaPinVigente))
      .handle("verificarLenguaje", ({ payload }) =>
        Effect.succeed(verificarLenguajeClaro(payload)),
      );
  }),
);

const CatalogoRegistroLive = HttpApiBuilder.group(CatalogoApi, "CatalogoRegistro", (handlers) =>
  Effect.gen(function* () {
    const contenidos = yield* ContenidoRepo;
    const flujo = yield* FlujoContenido;
    const permisos = yield* PermisosServicio;
    const archivosRegistro = yield* ArchivosServicio;
    const sql = yield* SqlClient.SqlClient;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    const quien = (headers: { readonly "x-usuario-prueba"?: typeof UsuarioPrueba.Type }) =>
      identificar(auth, usuariosPrueba, headers);

    const revisarVencimientos = (usuario: UsuarioCatalogo) =>
      Effect.gen(function* () {
        if (!usuario.roles.includes("revisor")) {
          return yield* new RolNoAutorizado({ rolRequerido: "revisor" });
        }
        return yield* permisos.revisarVencimientos();
      });

    const importar = (payload: ReadonlyArray<unknown>, usuario: UsuarioCatalogo) =>
      Effect.gen(function* () {
        if (!usuario.roles.includes("revisor")) {
          return yield* new RolNoAutorizado({ rolRequerido: "revisor" });
        }
        return yield* importarSemilla(payload).pipe(
          Effect.provideService(ContenidoRepo, contenidos),
          Effect.provideService(SqlClient.SqlClient, sql),
        );
      });

    return handlers
      .handle("listar", ({ headers, query }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => contenidos.listar(query.estado)),
        ),
      )
      .handle("obtener", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => contenidos.obtener(params.id)),
        ),
      )
      .handle("crear", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => flujo.crear(payload, usuario)),
        ),
      )
      .handle("editar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => flujo.editar(params.id, payload, usuario)),
        ),
      )
      .handle("listaDeChequeo", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => flujo.listaDeChequeo(params.id)),
        ),
      )
      .handle("enviarARevision", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => flujo.enviarARevision(params.id, usuario)),
        ),
      )
      .handle("devolver", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            flujo.devolver(params.id, payload.comentario, usuario),
          ),
        ),
      )
      .handle("publicar", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => flujo.publicar(params.id, usuario)),
        ),
      )
      .handle("retirar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            flujo.retirar(params.id, payload.motivo, usuario),
          ),
        ),
      )
      .handle("historial", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => flujo.historial(params.id)),
        ),
      )
      .handle("solicitarCarga", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            archivosRegistro.solicitarCarga(params.id, payload, usuario),
          ),
        ),
      )
      .handle("confirmarCarga", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            archivosRegistro.confirmar(params.id, usuario),
          ),
        ),
      )
      .handle("listarArchivos", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => archivosRegistro.listar(params.id)),
        ),
      )
      .handle("subirEvidencia", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            permisos.subirEvidencia(params.id, payload, usuario),
          ),
        ),
      )
      .handle("descargarEvidencia", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            permisos.descargarEvidencia(params.id, usuario),
          ),
        ),
      )
      .handle("listarPermisos", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => permisos.listar(params.id, usuario)),
        ),
      )
      .handle("registrarPermiso", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            permisos.registrar(params.id, payload, usuario),
          ),
        ),
      )
      .handle("revocarPermiso", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            permisos.revocar(params.id, payload.motivo, usuario),
          ),
        ),
      )
      .handle("revisarVencimientos", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => revisarVencimientos(usuario)),
        ),
      )
      .handle("importar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => importar(payload, usuario)),
        ),
      );
  }),
);

const CatalogoCuidadorLive = HttpApiBuilder.group(CatalogoApi, "CatalogoCuidador", (handlers) =>
  Effect.gen(function* () {
    const progreso = yield* ProgresoServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    const comoCuidador = (headers: { readonly "x-usuario-prueba"?: typeof UsuarioPrueba.Type }) =>
      Effect.gen(function* () {
        const usuario = yield* identificar(auth, usuariosPrueba, headers);
        if (!usuario.roles.includes("cuidador")) {
          return yield* new RolNoAutorizado({ rolRequerido: "cuidador" });
        }
        return usuario;
      });
    return handlers
      .handle("registrarProgreso", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            progreso.registrarAvances(usuario.id, payload),
          ),
        ),
      )
      .handle("curso", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            progreso.cursoConAvance(params.id, usuario.id),
          ),
        ),
      );
  }),
);

type Encabezados = { readonly "x-usuario-prueba"?: typeof UsuarioPrueba.Type };

const FilaNombre = Schema.Struct({ id: Schema.String, name: Schema.String });

/**
 * Display names of the given users, from Better Auth's table in the same database. Empty when that
 * table is not there (the in-memory auth of some tests).
 */
const nombresDe = (sql: SqlClient.SqlClient, ids: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    if (ids.length === 0) {
      return new Map<string, string>();
    }
    const [tabla] = yield* sql<{ readonly existe: boolean }>`
      SELECT to_regclass('public."user"') IS NOT NULL AS existe`;
    if (tabla?.existe !== true) {
      return new Map<string, string>();
    }
    const filas =
      yield* sql`SELECT id::text AS id, name FROM "user" WHERE id::text IN ${sql.in(ids)}`;
    const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaNombre))(filas);
    return new Map(decodificadas.map((fila) => [fila.id, fila.name]));
  });

/** Servers (role `servidor`) of an entity; every member when the auth table is not there. */
const servidoresDe = (sql: SqlClient.SqlClient, entidad: string) =>
  Effect.gen(function* () {
    const [tabla] = yield* sql<{ readonly existe: boolean }>`
      SELECT to_regclass('public."user"') IS NOT NULL AS existe`;
    const filas =
      tabla?.existe === true
        ? yield* sql<{ readonly usuarioId: string }>`
            SELECT m.usuario_id FROM catalogo.miembro_entidad m
            JOIN "user" u ON u.id::text = m.usuario_id
            WHERE m.entidad_codigo = ${entidad} AND coalesce(u.role, 'servidor') = 'servidor'`
        : yield* sql<{ readonly usuarioId: string }>`
            SELECT usuario_id FROM catalogo.miembro_entidad WHERE entidad_codigo = ${entidad}`;
    return filas.map((fila) => fila.usuarioId);
  });

/** Registrations with names: only participation, never practice results (rule 1). */
const conNombres = (sql: SqlClient.SqlClient, inscripciones: ReadonlyArray<Inscripcion>) =>
  Effect.map(
    nombresDe(
      sql,
      inscripciones.map((inscripcion) => inscripcion.cuidadorId),
    ),
    (nombres) =>
      inscripciones.map(
        (inscripcion) =>
          new Participante({
            cuidadorId: inscripcion.cuidadorId,
            nombre: nombres.get(inscripcion.cuidadorId) ?? "Persona sin nombre",
            estado: inscripcion.estado,
          }),
      ),
  );

const SesionesConsolaLive = HttpApiBuilder.group(CatalogoApi, "SesionesConsola", (handlers) =>
  Effect.gen(function* () {
    const sesiones = yield* SesionesServicio;
    const auth = yield* AuthServicio;
    const sql = yield* SqlClient.SqlClient;
    const { usuariosPrueba } = yield* ConfigConsola;
    const quien = (headers: Encabezados) => identificar(auth, usuariosPrueba, headers);
    return handlers
      .handle("participantes", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            Effect.flatMap(sesiones.inscripciones(params.id, usuario), (lista) =>
              conNombres(sql, lista),
            ),
          ),
        ),
      )
      .handle("aprobar", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => sesiones.aprobar(params.id, usuario)),
        ),
      )
      .handle("rechazar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            sesiones.rechazar(params.id, payload.motivo, usuario),
          ),
        ),
      )
      .handle("listar", ({ headers }) =>
        sinFallasDeInfraestructura(Effect.flatMap(quien(headers), sesiones.listar)),
      )
      .handle("programar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => sesiones.programar(payload, usuario)),
        ),
      )
      .handle("obtener", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), () => sesiones.detalle(params.id, null)),
        ),
      )
      .handle("cancelar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            sesiones.cancelar(params.id, payload.motivo, usuario),
          ),
        ),
      )
      .handle("inscripciones", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) => sesiones.inscripciones(params.id, usuario)),
        ),
      )
      .handle("marcarAsistencia", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            sesiones.marcarAsistencia(params.id, payload, usuario),
          ),
        ),
      );
  }),
);

const SesionesCuidadorLive = HttpApiBuilder.group(CatalogoApi, "SesionesCuidador", (handlers) =>
  Effect.gen(function* () {
    const sesiones = yield* SesionesServicio;
    const lider = yield* LiderServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    /** The caregiver and their entity, which decides which leader sessions they see. */
    const comoCuidador = (headers: Encabezados) =>
      Effect.gen(function* () {
        const usuario = yield* identificar(auth, usuariosPrueba, headers);
        if (!usuario.roles.includes("cuidador")) {
          return yield* new RolNoAutorizado({ rolRequerido: "cuidador" });
        }
        const entidad = Option.getOrNull(yield* lider.entidadDe(usuario.id));
        return { id: usuario.id, entidad };
      });
    return handlers
      .handle("disponibles", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.disponibles(usuario.id, usuario.entidad),
          ),
        ),
      )
      .handle("detalle", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.detalle(params.id, usuario.id, usuario.entidad),
          ),
        ),
      )
      .handle("inscribirse", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.inscribirse(params.id, usuario.id, usuario.entidad),
          ),
        ),
      )
      .handle("cancelarInscripcion", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.cancelarInscripcion(params.id, usuario.id),
          ),
        ),
      );
  }),
);

const MiRutaLive = HttpApiBuilder.group(CatalogoApi, "MiRuta", (handlers) =>
  Effect.gen(function* () {
    const rutas = yield* RutaServicio;
    const catarsis = yield* CatarsisServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    const comoCuidador = (headers: Encabezados) =>
      Effect.gen(function* () {
        const usuario = yield* identificar(auth, usuariosPrueba, headers);
        if (!usuario.roles.includes("cuidador")) {
          return yield* new RolNoAutorizado({ rolRequerido: "cuidador" });
        }
        return usuario;
      });
    return handlers
      .handle("ruta", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => rutas.ruta(usuario.id)),
        ),
      )
      .handle("parada", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            rutas.parada(params.tema, params.ciclo, usuario.id),
          ),
        ),
      )
      .handle("registrarEntradaCatarsis", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            rutas.registrarCatarsis(usuario.id, payload),
          ),
        ),
      )
      .handle("misEntradasCatarsis", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => rutas.misEntradasCatarsis(usuario.id)),
        ),
      )
      .handle("misCatarsis", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => catarsis.misCatarsis(usuario.id)),
        ),
      )
      .handle("borrarCatarsis", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            catarsis.borrarMia(usuario.id, params.id),
          ),
        ),
      )
      .handle("miTelefono", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => catarsis.telefonoDe(usuario.id)),
        ),
      )
      .handle("vincularTelefono", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            catarsis.vincularTelefono(usuario.id, payload.telefono),
          ),
        ),
      );
  }),
);

const CatarsisConsolaLive = HttpApiBuilder.group(CatalogoApi, "CatarsisConsola", (handlers) =>
  Effect.gen(function* () {
    const rutas = yield* RutaServicio;
    const catarsis = yield* CatarsisServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    return handlers
      .handle("resumen", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(identificar(auth, usuariosPrueba, headers), rutas.resumenCatarsis),
        ),
      )
      .handle("sentimientos", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(identificar(auth, usuariosPrueba, headers), catarsis.resumenSentimientos),
        ),
      );
  }),
);

const LiderLive = HttpApiBuilder.group(CatalogoApi, "Lider", (handlers) =>
  Effect.gen(function* () {
    const sesiones = yield* SesionesServicio;
    const lider = yield* LiderServicio;
    const adaptaciones = yield* AdaptacionesServicio;
    const recomendador = yield* Recomendador;
    const personalizador = yield* Personalizador;
    const auth = yield* AuthServicio;
    const sql = yield* SqlClient.SqlClient;
    const { usuariosPrueba } = yield* ConfigConsola;
    /** The leader and their entity; a leader without one cannot act yet. */
    const comoLider = (headers: Encabezados) =>
      Effect.gen(function* () {
        const usuario = yield* identificar(auth, usuariosPrueba, headers);
        if (!usuario.roles.includes("lider")) {
          return yield* new RolNoAutorizado({ rolRequerido: "lider" });
        }
        const entidad = yield* lider.entidadDe(usuario.id);
        if (Option.isNone(entidad)) {
          return yield* new SinEntidad({
            motivo: "Un administrador debe asignarte a tu entidad",
          });
        }
        return { usuario, entidad: entidad.value };
      });
    const temasPorReforzar = (entidad: string) =>
      Effect.gen(function* () {
        const totales = yield* lider.totales(yield* servidoresDe(sql, entidad));
        return totales?.temasPorReforzar ?? [];
      });
    return handlers
      .handle("resumen", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.gen(function* () {
            const { entidad } = yield* comoLider(headers);
            const servidores = yield* servidoresDe(sql, entidad);
            return new ResumenEntidad({
              entidad: yield* lider.entidad(entidad),
              personas: servidores.length,
              totales: yield* lider.totales(servidores),
              sesiones: yield* sesiones.listarDeEntidad(entidad),
            });
          }),
        ),
      )
      .handle("contenidos", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), () => lider.contenidosParaLider),
        ),
      )
      .handle("recomendar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.gen(function* () {
            const { entidad } = yield* comoLider(headers);
            const contenidos = yield* lider.contenidosParaLider;
            const propuesta = yield* recomendador.recomendar(
              payload,
              contenidos,
              yield* temasPorReforzar(entidad),
            );
            return Option.isSome(propuesta)
              ? propuesta.value
              : yield* new SinEntidad({
                  motivo: "Todavía no hay contenido habilitado para líderes",
                });
          }),
        ),
      )
      .handle("programar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), ({ usuario, entidad }) =>
            sesiones.programar(payload, usuario, entidad),
          ),
        ),
      )
      .handle("participantes", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), ({ usuario, entidad }) =>
            Effect.flatMap(sesiones.inscripciones(params.id, usuario, entidad), (lista) =>
              conNombres(sql, lista),
            ),
          ),
        ),
      )
      .handle("marcarAsistencia", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), ({ usuario, entidad }) =>
            sesiones.marcarAsistencia(params.id, payload, usuario, entidad),
          ),
        ),
      )
      .handle("cancelar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), ({ usuario, entidad }) =>
            sesiones.cancelar(params.id, payload.motivo, usuario, entidad),
          ),
        ),
      )
      .handle("personalizar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.gen(function* () {
            const { entidad } = yield* comoLider(headers);
            const contexto = yield* adaptaciones.contextoParaPersonalizar(
              payload.contenidoId,
              entidad,
            );
            return yield* personalizador.personalizar(
              {
                contenido: contexto.contenido,
                entidad: contexto.entidad,
                objetivo: payload.objetivo,
                formatoExportacion: payload.formatoExportacion,
                temasPorReforzar: yield* temasPorReforzar(entidad),
                extractoOriginal: contexto.extractoOriginal,
              },
              payload.proveedor,
            );
          }),
        ),
      )
      .handle("guardarAdaptacion", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoLider(headers), ({ usuario, entidad }) =>
            adaptaciones.guardarParaSesion(params.id, payload, usuario, entidad),
          ),
        ),
      );
  }),
);

const ConsolaLideresLive = HttpApiBuilder.group(CatalogoApi, "ConsolaLideres", (handlers) =>
  Effect.gen(function* () {
    const lider = yield* LiderServicio;
    const catarsis = yield* CatarsisServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    const quien = (headers: Encabezados) => identificar(auth, usuariosPrueba, headers);
    /** Entity membership and phone assignment are user management: only an administrator may change them. */
    const comoAdmin = Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const sesion = yield* auth.sesion(request.headers);
      if (Option.isNone(sesion)) {
        return yield* new UsuarioNoIdentificado({ motivo: "Inicia sesión para continuar" });
      }
      if (sesion.value.role !== "admin") {
        return yield* new RolNoAutorizado({ rolRequerido: "admin" });
      }
      return new UsuarioCatalogo({
        id: sesion.value.id,
        roles: aRolesCatalogo(sesion.value.role),
      });
    });
    return handlers
      .handle("habilitados", ({ headers }) =>
        sinFallasDeInfraestructura(Effect.flatMap(quien(headers), () => lider.habilitados)),
      )
      .handle("habilitar", ({ headers, params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(quien(headers), (usuario) =>
            Effect.map(
              lider.habilitar(params.id, payload.habilitado, usuario),
              (habilitado) => new HabilitacionLider({ habilitado }),
            ),
          ),
        ),
      )
      .handle("entidades", ({ headers }) =>
        sinFallasDeInfraestructura(Effect.flatMap(quien(headers), () => lider.entidades)),
      )
      .handle("miembros", () =>
        sinFallasDeInfraestructura(Effect.flatMap(comoAdmin, () => lider.miembros)),
      )
      .handle("asignar", ({ params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoAdmin, () =>
            Effect.map(
              lider.asignar(params.usuarioId, payload.entidad),
              (entidad) => new AsignacionEntidad({ entidad }),
            ),
          ),
        ),
      )
      .handle("telefonos", () =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoAdmin, (admin) => catarsis.listarTelefonos(admin)),
        ),
      )
      .handle("asignarTelefono", ({ params, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoAdmin, () =>
            catarsis
              .vincularTelefono(params.usuarioId, payload.telefono, { permitirReasignar: true })
              .pipe(Effect.catchTag("TelefonoYaVinculado", Effect.die)),
          ),
        ),
      );
  }),
);

const leerUsuarioPrueba = Schema.decodeUnknownOption(UsuarioPrueba);

/**
 * `GET /api/catalogo/adaptaciones/:id/archivo` streams the generated PDF or PPTX binary. Only the
 * EHS team or a member of the adaptation's entity may download it.
 */
const RutaAdaptacionesLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const adaptaciones = yield* AdaptacionesServicio;
    const lider = yield* LiderServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    yield* router.add("GET", `${catalogoRoutes.adaptaciones}/:id/archivo`, (request) =>
      Effect.gen(function* () {
        const params = yield* HttpRouter.params;
        const id = params["id"] ?? "";
        const sesion = yield* auth.sesion(request.headers);
        let usuario: UsuarioCatalogo | undefined;
        if (Option.isSome(sesion)) {
          usuario = new UsuarioCatalogo({
            id: sesion.value.id,
            roles: aRolesCatalogo(sesion.value.role),
          });
        } else if (usuariosPrueba) {
          const cabecera = Option.getOrUndefined(Headers.get(request.headers, "x-usuario-prueba"));
          const codigo = leerUsuarioPrueba(cabecera);
          if (Option.isSome(codigo)) {
            usuario = USUARIOS_PRUEBA[codigo.value];
          }
        }
        if (usuario === undefined) {
          return HttpServerResponse.text("Inicia sesión para ver este archivo", { status: 401 });
        }
        const esEquipo = usuario.roles.includes("autor") || usuario.roles.includes("revisor");
        const entidad = Option.getOrNull(yield* lider.entidadDe(usuario.id));
        const descarga = yield* adaptaciones.descargar(id, entidad, esEquipo);
        const disposicion = descarga.mime === MIME_POR_FORMATO.pdf ? "inline" : "attachment";
        return HttpServerResponse.uint8Array(descarga.bytes, {
          contentType: descarga.mime,
          headers: {
            "content-disposition": `${disposicion}; filename="${descarga.nombreArchivo}"`,
            "cache-control": "private, max-age=300",
          },
        });
      }).pipe(
        Effect.catchTag("AdaptacionNoEncontrada", () =>
          Effect.succeed(
            HttpServerResponse.text("Archivo adaptado no encontrado", { status: 404 }),
          ),
        ),
        Effect.catchTags({ SqlError: Effect.die, SchemaError: Effect.die }),
      ),
    );
  }),
);

/**
 * The catalog HTTP API. It needs a `SqlClient` and `AlmacenArchivos`: the caller decides which
 * database (PGlite locally and in tests, HorizonDB in Azure) and storage layer to share.
 */
export const CatalogoApiLive = Layer.mergeAll(
  HttpApiBuilder.layer(CatalogoApi).pipe(
    Layer.provide(
      Layer.mergeAll(
        CatalogoLecturaLive,
        CatalogoRegistroLive,
        CatalogoCuidadorLive,
        SesionesConsolaLive,
        SesionesCuidadorLive,
        MiRutaLive,
        CatarsisConsolaLive,
        LiderLive,
        ConsolaLideresLive,
      ),
    ),
  ),
  RutaAdaptacionesLive,
).pipe(
  Layer.provide(
    Layer.mergeAll(
      RutaServicioLive,
      LiderServicioLive,
      CatarsisServicioLive,
      RecomendadorLive,
      PersonalizadorLive,
      AdaptacionesServicioLive.pipe(Layer.provide(LiderServicioLive)),
    ),
  ),
  Layer.provide(
    Layer.mergeAll(
      PermisosServicioLive,
      ArchivosServicioLive,
      ProgresoServicioLive,
      SesionesServicioLive,
    ).pipe(
      Layer.provideMerge(CifradoLive),
      Layer.provideMerge(FlujoContenidoLive),
      Layer.provideMerge(Layer.mergeAll(ContenidoRepoLive, MatrizRepoLive)),
    ),
  ),
);
