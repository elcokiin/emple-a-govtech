import { BaseDatosLocal, ContenidoRepoLive, prepararCatalogo } from "@govtech/catalogo";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import { SimuladorMockLive, SimuladorMockSinJuezLive } from "../src/index.ts";
import type { SimuladorServicio } from "../src/index.ts";

/**
 * One in-memory PGlite database, migrated and loaded with the seed that ships with the catalog, plus
 * the deterministic simulator. Shared by every test in the file; attempts are namespaced by
 * `usuarioId`, so tests stay independent.
 */
const baseConSemilla = Layer.effectDiscard(
  prepararCatalogo().pipe(Effect.provide(ContenidoRepoLive)),
).pipe(Layer.provideMerge(BaseDatosLocal()));

const infraestructura = ContenidoRepoLive.pipe(Layer.provideMerge(baseConSemilla));

const capa = SimuladorMockLive.pipe(Layer.provideMerge(infraestructura));

export const runtime = ManagedRuntime.make(capa);

export const ejecutar = <A, E>(programa: Effect.Effect<A, E, SimuladorServicio>): Promise<A> =>
  runtime.runPromise(programa);

export const liberar = (): Promise<void> =>
  Promise.all([runtime.dispose(), runtimeSinJuez.dispose()]).then(() => undefined);

/** Same simulator without a judge: the default of production when no provider is configured. */
const runtimeSinJuez = ManagedRuntime.make(
  SimuladorMockSinJuezLive.pipe(Layer.provideMerge(infraestructura)),
);

export const ejecutarSinJuez = <A, E>(
  programa: Effect.Effect<A, E, SimuladorServicio>,
): Promise<A> => runtimeSinJuez.runPromise(programa);
