import {
  ContenidoRepo,
  ContenidoRepoLive,
  FlujoContenido,
  FlujoContenidoLive,
  MatrizRepo,
  MatrizRepoLive,
  AlmacenLive,
  ArchivosServicio,
  ArchivosServicioLive,
  CifradoLive,
  PermisosServicio,
  PermisosServicioLive,
  ProgresoServicio,
  ProgresoServicioLive,
  RutaServicio,
  RutaServicioLive,
  SesionesServicio,
  SesionesServicioLive,
  importarSemilla,
} from "@govtech/catalogo";
import { aRolesCatalogo } from "@govtech/domain/auth";
import {
  RolNoAutorizado,
  UsuarioCatalogo,
  UsuarioNoIdentificado,
  verificarLenguajeClaro,
} from "@govtech/domain/catalogo";
import { CatalogoApi, type UsuarioPrueba } from "@govtech/domain/catalogo/api";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as SqlClient from "effect/sql/SqlClient";
import { AuthServicio, type ServicioAuth } from "./auth.ts";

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

const SesionesConsolaLive = HttpApiBuilder.group(CatalogoApi, "SesionesConsola", (handlers) =>
  Effect.gen(function* () {
    const sesiones = yield* SesionesServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    const quien = (headers: Encabezados) => identificar(auth, usuariosPrueba, headers);
    return handlers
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
      .handle("disponibles", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => sesiones.disponibles(usuario.id)),
        ),
      )
      .handle("detalle", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.detalle(params.id, usuario.id),
          ),
        ),
      )
      .handle("inscribirse", ({ headers, params }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) =>
            sesiones.inscribirse(params.id, usuario.id),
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
      .handle("contar", ({ headers, payload }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => rutas.contar(usuario.id, payload)),
        ),
      )
      .handle("loQueConte", ({ headers }) =>
        sinFallasDeInfraestructura(
          Effect.flatMap(comoCuidador(headers), (usuario) => rutas.loQueConte(usuario.id)),
        ),
      );
  }),
);

const CuentameConsolaLive = HttpApiBuilder.group(CatalogoApi, "CuentameConsola", (handlers) =>
  Effect.gen(function* () {
    const rutas = yield* RutaServicio;
    const auth = yield* AuthServicio;
    const { usuariosPrueba } = yield* ConfigConsola;
    return handlers.handle("resumen", ({ headers }) =>
      sinFallasDeInfraestructura(
        Effect.flatMap(identificar(auth, usuariosPrueba, headers), rutas.resumen),
      ),
    );
  }),
);

/**
 * The catalog HTTP API. It needs a `SqlClient`: the caller decides which database (PGlite locally
 * and in tests, HorizonDB in Azure).
 */
export const CatalogoApiLive = HttpApiBuilder.layer(CatalogoApi).pipe(
  Layer.provide(
    Layer.mergeAll(
      CatalogoLecturaLive,
      CatalogoRegistroLive,
      CatalogoCuidadorLive,
      SesionesConsolaLive,
      SesionesCuidadorLive,
      MiRutaLive,
      CuentameConsolaLive,
    ),
  ),
  Layer.provide(RutaServicioLive),
  Layer.provide(
    Layer.mergeAll(
      PermisosServicioLive,
      ArchivosServicioLive,
      ProgresoServicioLive,
      SesionesServicioLive,
    ).pipe(
      Layer.provideMerge(Layer.mergeAll(AlmacenLive, CifradoLive)),
      Layer.provideMerge(FlujoContenidoLive),
      Layer.provideMerge(Layer.mergeAll(ContenidoRepoLive, MatrizRepoLive)),
    ),
  ),
);
