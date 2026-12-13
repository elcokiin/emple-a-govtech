import { CatalogoApi } from "@govtech/domain/catalogo/api";
import { ContenidoRepo, ContenidoRepoLive, MatrizRepo, MatrizRepoLive } from "@govtech/catalogo";
import * as Effect from "effect/Effect";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as Layer from "effect/Layer";

/**
 * Database and decoding failures are not part of the contract: they become a 500 and are logged.
 * Only the domain errors the endpoint declares (ContenidoNoEncontrado) reach the client.
 */
const sinFallasDeInfraestructura = <A, E extends { readonly _tag: string }, R>(
  efecto: Effect.Effect<A, E, R>,
) => efecto.pipe(Effect.catchTags({ SqlError: Effect.die, SchemaError: Effect.die }));

const CatalogoLecturaLive = HttpApiBuilder.group(CatalogoApi, "CatalogoLectura", (handlers) =>
  Effect.gen(function* () {
    const matriz = yield* MatrizRepo;
    const contenidos = yield* ContenidoRepo;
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
      .handle("casos", ({ query }) => sinFallasDeInfraestructura(contenidos.listarCasos(query)));
  }),
);

/**
 * The catalog HTTP API. It needs a `SqlClient`: the caller decides which database (PGlite locally
 * and in tests, HorizonDB in Azure).
 */
export const CatalogoApiLive = HttpApiBuilder.layer(CatalogoApi).pipe(
  Layer.provide(CatalogoLecturaLive),
  Layer.provide(Layer.mergeAll(ContenidoRepoLive, MatrizRepoLive)),
);
