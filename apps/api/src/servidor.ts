import {
  AlmacenArchivos,
  AlmacenLive,
  ContenidoRepoLive,
  LiderServicioLive,
  SesionesServicioLive,
  prepararCatalogo,
  sembrarLideresDemo,
  sembrarRutaDemo,
  sembrarSesionesDemo,
} from "@govtech/catalogo";
import type { ContenidoRepo } from "@govtech/catalogo";
import type { SimuladorServicio } from "@govtech/simulador";
import { SimuladorLive } from "@govtech/simulador";
import * as Effect from "effect/Effect";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import { createApiLive, PlataformaHttpLive } from "./app.ts";
import { AuthApiLive, AuthServicio, AuthSqlLive, origenesConfiables } from "./auth.ts";
import { CatalogoApiLive, ConfigConsola, ConfigConsolaLive } from "./catalogo.ts";
import { crearSimuladorApiLive } from "./simulador.ts";

/** Cookies travel on every request, so only the origins listed for Better Auth may call the API. */
const corsServidor = HttpMiddleware.cors({
  allowedOrigins: (origen) => origenesConfiables().includes(origen),
  allowedMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["content-type", "authorization", "x-usuario-prueba", "x-avisos-token"],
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
 * The full server: the system API (also served by the Cloudflare Worker), Better Auth under
 * `/api/auth/*`, the catalog API and the simulator API. Better Auth shares the same `SqlClient`
 * database (HorizonDB in Azure or PGlite locally) unless a test passes an alternative layer.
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
) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(
      createApiLive(),
      AuthApiLive,
      CatalogoApiLive.pipe(Layer.provide(PlataformaHttpLive)),
      crearSimuladorApiLive(capaSimulador).pipe(Layer.provide(PlataformaHttpLive)),
      capaDemo,
    ).pipe(
      Layer.provide(capaAuth),
      Layer.provide(baseDatos),
      Layer.provide(AlmacenLive),
      Layer.provide(configConsola),
    ),
    { middleware: corsServidor },
  );
