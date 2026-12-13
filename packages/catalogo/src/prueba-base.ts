import * as Effect from "effect/Effect";
import type * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { BaseDatosLocal } from "./base-datos.ts";
import { ContenidoRepo, ContenidoRepoLive } from "./contenido-repo.ts";
import { AlmacenArchivos, AlmacenMemoria } from "./almacen.ts";
import { ArchivosServicio, ArchivosServicioLive } from "./archivos.ts";
import { CifradoPrueba } from "./cifrado.ts";
import { FlujoContenido, FlujoContenidoLive } from "./flujo.ts";
import { PermisosServicio, PermisosServicioLive } from "./permisos.ts";
import { ProgresoServicio, ProgresoServicioLive } from "./progreso.ts";
import { CatarsisServicio, CatarsisServicioLive } from "./catarsis.ts";
import { LiderServicio, LiderServicioLive } from "./lider.ts";
import { RutaServicio, RutaServicioLive } from "./ruta.ts";
import { SesionesServicio, SesionesServicioLive } from "./sesiones.ts";
import { sembrarMaestros } from "./maestros.ts";
import { MatrizRepo, MatrizRepoLive } from "./matriz-repo.ts";
import { migrar } from "./migraciones/index.ts";

type Servicios =
  | ContenidoRepo
  | MatrizRepo
  | FlujoContenido
  | PermisosServicio
  | ArchivosServicio
  | ProgresoServicio
  | SesionesServicio
  | RutaServicio
  | LiderServicio
  | CatarsisServicio
  | AlmacenArchivos
  | SqlClient.SqlClient;

/** A fresh in-memory database per call, migrated and seeded, with the repositories wired. */
const baseNueva = Layer.mergeAll(RutaServicioLive, LiderServicioLive, CatarsisServicioLive).pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      PermisosServicioLive,
      ArchivosServicioLive,
      ProgresoServicioLive,
      SesionesServicioLive,
    ),
  ),
  Layer.provideMerge(Layer.mergeAll(AlmacenMemoria, CifradoPrueba)),
  Layer.provideMerge(FlujoContenidoLive),
  Layer.provideMerge(Layer.mergeAll(ContenidoRepoLive, MatrizRepoLive)),
  Layer.provideMerge(BaseDatosLocal()),
);

const preparado = <A, E>(programa: Effect.Effect<A, E, Servicios>) =>
  Effect.gen(function* () {
    yield* migrar;
    yield* sembrarMaestros;
    return yield* programa;
  }).pipe(Effect.provide(baseNueva));

/** Test-only runner: the runtime edge of a test is the test itself. */
export const ejecutar = <A, E>(programa: Effect.Effect<A, E, Servicios>): Promise<A> =>
  Effect.runPromise(preparado(programa));

export const ejecutarExit = <A, E>(
  programa: Effect.Effect<A, E, Servicios>,
): Promise<Exit.Exit<A, unknown>> => Effect.runPromiseExit(preparado(programa));
