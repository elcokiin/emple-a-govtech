import { ContenidoRepo, ContenidoRepoLive, MatrizRepo, MatrizRepoLive } from "@govtech/catalogo";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { ErrorFuenteCatalogo, FuenteCatalogoMcp } from "./catalogo-mcp.ts";

/**
 * PostgreSQL-backed implementation of `FuenteCatalogoMcp`. Reads live published protocols,
 * Reto Diario cards, micro-courses (with lessons), teaching materials, practice cases, and the
 * 2026 training matrix from `catalogo.*` (HorizonDB in Azure or local PGlite).
 */
export const FuenteCatalogoPostgresLive: Layer.Layer<
  FuenteCatalogoMcp,
  never,
  SqlClient.SqlClient
> = Layer.effect(
  FuenteCatalogoMcp,
  Effect.gen(function* () {
    const contenidos = yield* ContenidoRepo;
    const matriz = yield* MatrizRepo;

    const mapearError = (error: { readonly message?: string }): ErrorFuenteCatalogo =>
      new ErrorFuenteCatalogo({
        motivo: error.message ?? "Error consultando el catálogo en PostgreSQL.",
      });

    return {
      listarPublicados: (filtro) =>
        contenidos.listarPublicados(filtro).pipe(Effect.mapError(mapearError)),
      obtenerProtocolo: (codigo) =>
        contenidos.obtenerProtocolo(codigo).pipe(
          Effect.catchTags({
            SqlError: (error) => Effect.fail(mapearError(error)),
            SchemaError: (error) => Effect.fail(mapearError(error)),
          }),
        ),
      listarCasos: (filtro) => contenidos.listarCasos(filtro).pipe(Effect.mapError(mapearError)),
      listarArbol: matriz.listarArbol.pipe(Effect.mapError(mapearError)),
      listarCompetencias: matriz.listarCompetencias.pipe(Effect.mapError(mapearError)),
    };
  }),
).pipe(Layer.provide(Layer.merge(ContenidoRepoLive, MatrizRepoLive)));
