import {
  AlmacenArchivos,
  AlmacenLive,
  CatarsisServicio,
  CatarsisServicioLive,
  ContenidoRepoLive,
  LiderServicioLive,
  PreferenciasAvisosServicio,
  PreferenciasAvisosServicioLive,
  SesionesServicioLive,
  prepararCatalogo,
  sembrarCatarsisDemo,
  sembrarLideresDemo,
  sembrarRutaDemo,
  sembrarSesionesDemo,
} from "@govtech/catalogo";
import type { ContenidoRepo } from "@govtech/catalogo";
import type { SimuladorServicio } from "@govtech/simulador";
import { SimuladorLive } from "@govtech/simulador";
import { AvisosStore, CatarsisStore } from "@govtech/whatsapp";
import * as Effect from "effect/Effect";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import { createApiLive, createLiveDeps, PlataformaHttpLive } from "./app.ts";
import { AuthApiLive, AuthServicio, AuthSqlLive, origenesConfiables } from "./auth.ts";
import { CatalogoApiLive, ConfigConsola, ConfigConsolaLive } from "./catalogo.ts";
import { capaCatalogoMcp } from "./catalogo-mcp.ts";
import { FuenteCatalogoPostgresLive } from "./catalogo-mcp-postgres.ts";
import { crearSimuladorApiLive } from "./simulador.ts";

/**
 * Bridges the PostgreSQL `CatarsisServicio` to the `@govtech/whatsapp` `CatarsisStore` contract
 * so incoming Kapso voice transcripts persist directly to PostgreSQL (PGlite locally, HorizonDB in
 * Azure) and immediately link to `servidor` users and their entity/supervisor.
 */
const CatarsisStoreSqlLive: Layer.Layer<CatarsisStore, never, SqlClient.SqlClient> = Layer.effect(
  CatarsisStore,
  Effect.gen(function* () {
    const servicio = yield* CatarsisServicio;
    return {
      guardarPendiente: (entrada) => servicio.guardarPendiente(entrada).pipe(Effect.orDie),
      obtenerPendiente: (identidadWhatsapp) =>
        servicio.obtenerPendiente(identidadWhatsapp).pipe(Effect.orDie),
      tieneConsentimientoAutorizado: (identidadWhatsapp, telefono) =>
        servicio.tieneConsentimientoAutorizado(identidadWhatsapp, telefono).pipe(Effect.orDie),
      registrarConsentimiento: (identidadWhatsapp, telefono, autorizado) =>
        servicio
          .registrarConsentimiento(identidadWhatsapp, telefono, autorizado)
          .pipe(Effect.orDie),
      registrarInteraccion: (entrada) =>
        servicio.registrarInteraccionWhatsapp(entrada).pipe(Effect.orDie),
      autorizar: (id, analisis) => servicio.autorizar(id, analisis).pipe(Effect.orDie),
      rechazar: (id) => servicio.rechazar(id).pipe(Effect.orDie),
    };
  }),
).pipe(Layer.provide(CatarsisServicioLive));

/**
 * Bridges PostgreSQL `PreferenciasAvisosServicio` to `@govtech/whatsapp` `AvisosStore` so WhatsApp
 * reminder opt-in/opt-out preferences persist durably in PostgreSQL (PGlite locally, HorizonDB in
 * Azure).
 */
const AvisosStoreSqlLive: Layer.Layer<AvisosStore, never, SqlClient.SqlClient> = Layer.effect(
  AvisosStore,
  Effect.gen(function* () {
    const servicio = yield* PreferenciasAvisosServicio;
    return {
      obtener: (identidad) => servicio.obtener(identidad).pipe(Effect.orDie),
      guardar: (identidad, preferencia) =>
        servicio.guardar(identidad, preferencia).pipe(Effect.orDie),
    };
  }),
).pipe(Layer.provide(PreferenciasAvisosServicioLive));

/** Cookies travel on every request, so only the origins listed for Better Auth may call the API. */
const corsServidor = HttpMiddleware.cors({
  allowedOrigins: (origen) => origenesConfiables().includes(origen),
  allowedMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "content-type",
    "authorization",
    "x-usuario-prueba",
    "x-avisos-token",
    "mcp-session-id",
    "mcp-protocol-version",
    "mcp-method",
    "mcp-name",
  ],
  credentials: true,
});

/**
 * Wraps a database so that, before serving, it is migrated and loaded with the seed that ships with
 * the repository. Used locally (in-memory PGlite) and in tests; HorizonDB is loaded with
 * `bun run catalogo:cargar` instead.
 */
export const conSemilla = <E>(baseDatos: Layer.Layer<SqlClient.SqlClient, E>) =>
  Layer.effectDiscard(
    prepararCatalogo().pipe(
      Effect.tap(({ resumen }) =>
        Effect.logInfo(
          `Catálogo listo: ${resumen.publicados.length + resumen.sinCambios.length} contenidos cargados`,
        ),
      ),
      Effect.provide(ContenidoRepoLive),
    ),
  ).pipe(Layer.provideMerge(baseDatos));

/** Fallback caregiver of the demo data when the demo account does not exist. */
const CUIDADOR_PRUEBA = "c0de0000-0000-4000-8000-00000000c001";

/**
 * Demo data for local development: it belongs to the demo `servidor` account, so signing in with it
 * shows it. It needs `AuthServicio` so it runs after that account was seeded. Never used with
 * HorizonDB.
 */
export const DatosDemoLive = Layer.effectDiscard(
  Effect.gen(function* () {
    yield* AuthServicio;
    const sql = yield* SqlClient.SqlClient;
    const cuentas = yield* sql<{ readonly id: string; readonly email: string }>`
      SELECT id, email FROM "user" WHERE email LIKE '%@bogota.gov.co'`;
    const idDe = (correo: string) => cuentas.find((cuenta) => cuenta.email === correo)?.id;
    const cuidador = idDe("servidor@bogota.gov.co") ?? CUIDADOR_PRUEBA;
    yield* sembrarSesionesDemo(cuidador);
    yield* sembrarRutaDemo(cuidador);
    const lider = idDe("lider@bogota.gov.co");
    if (lider !== undefined) {
      const servidores = cuentas
        .filter((cuenta) => /^servidor\d*@/u.test(cuenta.email))
        .map((cuenta) => cuenta.id);
      yield* sembrarLideresDemo(lider, servidores);
      yield* sembrarCatarsisDemo(servidores);
    }
    yield* Effect.logInfo("Datos de demostración listos");
  }).pipe(Effect.orDie),
).pipe(
  Layer.provide(
    Layer.mergeAll(SesionesServicioLive, LiderServicioLive).pipe(
      Layer.provideMerge(ContenidoRepoLive),
    ),
  ),
);

/**
 * The full server: the system API (health, WhatsApp avisos, assistant), Better Auth under
 * `/api/auth/*`, the catalog API, the simulator API, and the catalog MCP server under `/mcp`.
 * Better Auth, catalog, catarsis, and avisos preferences share the same `SqlClient` database
 * (HorizonDB in Azure or PGlite locally) unless a test passes an alternative layer.
 */
export const crearServidor = <E>(
  baseDatos: Layer.Layer<SqlClient.SqlClient, E>,
  configConsola: Layer.Layer<ConfigConsola> = ConfigConsolaLive,
  capaSimulador: Layer.Layer<SimuladorServicio, never, ContenidoRepo> = SimuladorLive,
  capaAuth: Layer.Layer<AuthServicio, never, SqlClient.SqlClient> = AuthSqlLive(),
  capaDemo: Layer.Layer<
    never,
    never,
    AuthServicio | SqlClient.SqlClient | AlmacenArchivos
  > = Layer.empty,
  capaApi?: Layer.Layer<never, never, HttpRouter.HttpRouter | SqlClient.SqlClient>,
) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(
      capaApi ?? createApiLive(createLiveDeps(CatarsisStoreSqlLive, AvisosStoreSqlLive)),
      AuthApiLive,
      CatalogoApiLive.pipe(Layer.provide(PlataformaHttpLive)),
      crearSimuladorApiLive(capaSimulador).pipe(Layer.provide(PlataformaHttpLive)),
      capaCatalogoMcp().pipe(Layer.provide(FuenteCatalogoPostgresLive)),
      capaCatalogoMcp({ path: "/api/mcp" }).pipe(Layer.provide(FuenteCatalogoPostgresLive)),
      capaDemo,
    ).pipe(
      Layer.provide(capaAuth),
      Layer.provide(baseDatos),
      Layer.provide(AlmacenLive),
      Layer.provide(configConsola),
    ),
    { middleware: corsServidor },
  );
