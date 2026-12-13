import { BaseDatosAzure, BaseDatosLocal, usaHorizonDb } from "@govtech/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { capaCatalogoMcp, corsCatalogoMcp } from "./catalogo-mcp.ts";
import { FuenteCatalogoPostgresLive } from "./catalogo-mcp-postgres.ts";
import { conSemilla } from "./servidor.ts";

/**
 * Standalone Streamable HTTP MCP server for Cuidadores de la Confianza.
 *
 * Reads live published protocols, Reto Diario cards, micro-courses (with lessons), teaching
 * materials, practice cases, and the 2026 training matrix from PostgreSQL (HorizonDB when
 * `CATALOGO_DATABASE_URL` is configured, or in-memory PGlite with the repository seed otherwise),
 * plus the Manual de Servicio a la Ciudadanía V3 general chapters and 11 principles.
 *
 * Start with: `bun run mcp:catalogo` (defaults to `http://localhost:3002/mcp`).
 */

const usaAzure = usaHorizonDb();
const baseDatos: Layer.Layer<SqlClient.SqlClient, unknown> = usaAzure
  ? BaseDatosAzure
  : conSemilla(BaseDatosLocal());

const SaludMcpLive = HttpRouter.add(
  "GET",
  "/health",
  Effect.succeed(
    HttpServerResponse.jsonUnsafe({
      status: "ok",
      server: "govtech-cuidadores-catalogo",
      endpoint: "/mcp",
      database: usaAzure ? "azure-horizondb" : "pglite-seed",
    }),
  ),
);

const { handler, dispose } = HttpRouter.toWebHandler(
  Layer.mergeAll(
    SaludMcpLive,
    capaCatalogoMcp().pipe(Layer.provide(FuenteCatalogoPostgresLive)),
  ).pipe(Layer.provide(baseDatos)),
  { middleware: corsCatalogoMcp },
);

const port = Number(process.env["CATALOGO_MCP_PORT"] ?? 3002);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`Cuidadores Catalog MCP listening on ${server.url.href}mcp`);
console.log(
  `Database: ${usaAzure ? "Azure HorizonDB (PostgreSQL)" : "in-memory PGlite (PostgreSQL) with repository seed"}`,
);
console.log(`Configure the bot with: CATALOGO_MCP_URL=${server.url.href}mcp`);

const shutdown = async () => {
  await dispose();
  await server.stop();
  process.exit(0);
};

const handleSignal = () => {
  void shutdown();
};

process.on("SIGINT", handleSignal);
process.on("SIGTERM", handleSignal);
