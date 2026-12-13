import {
  ContenidoRepoLive,
  SesionesServicioLive,
  prepararCatalogo,
  sembrarRutaDemo,
  sembrarSesionesDemo,
} from "@govtech/catalogo";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { createApiLive, PlataformaHttpLive, cors } from "./app.ts";
import { CatalogoApiLive, ConfigConsola, ConfigConsolaLive } from "./catalogo.ts";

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
 * Adds the demo data on top of a seeded database: sessions (one per modality and one that already
 * started), and the test caregiver's progress and streak with anonymous Cuéntame entries. Local
 * development only: tests and HorizonDB never get them.
 */
export const conDatosDemo = <E>(baseDatos: Layer.Layer<SqlClient.SqlClient, E>) =>
  Layer.effectDiscard(
    Effect.andThen(sembrarSesionesDemo, sembrarRutaDemo).pipe(
      Effect.tap(() => Effect.logInfo("Sesiones y ruta de demostración listas")),
      Effect.provide(SesionesServicioLive.pipe(Layer.provide(ContenidoRepoLive))),
    ),
  ).pipe(Layer.provideMerge(baseDatos));

/**
 * The full local server: the system API (also served by the Cloudflare Worker) and the catalog API,
 * which needs `baseDatos`. Console settings come from the environment unless a test passes them.
 * Returns a standard `Request`/`Response` handler.
 */
export const crearServidor = <E>(
  baseDatos: Layer.Layer<SqlClient.SqlClient, E>,
  configConsola: Layer.Layer<ConfigConsola> = ConfigConsolaLive,
) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(createApiLive(), CatalogoApiLive.pipe(Layer.provide(PlataformaHttpLive))).pipe(
      Layer.provide(baseDatos),
      Layer.provide(configConsola),
    ),
    { middleware: cors },
  );
