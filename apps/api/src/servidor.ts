import { ContenidoRepoLive, prepararCatalogo } from "@govtech/catalogo";
import type { ContenidoRepo } from "@govtech/catalogo";
import type { SimuladorServicio } from "@govtech/simulador";
import { SimuladorLive } from "@govtech/simulador";
import * as Effect from "effect/Effect";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { createApiLive, PlataformaHttpLive } from "./app.ts";
import { AuthApiLive, AuthSqlLive, origenesConfiables, type AuthServicio } from "./auth.ts";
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
) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(
      createApiLive(),
      AuthApiLive,
      CatalogoApiLive.pipe(Layer.provide(PlataformaHttpLive)),
      crearSimuladorApiLive(capaSimulador).pipe(Layer.provide(PlataformaHttpLive)),
    ).pipe(Layer.provide(capaAuth), Layer.provide(baseDatos), Layer.provide(configConsola)),
    { middleware: corsServidor },
  );
