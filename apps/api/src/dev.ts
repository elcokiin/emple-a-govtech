import { BaseDatosAzure, BaseDatosLocal, usaHorizonDb } from "@govtech/catalogo";
import { SimuladorLive } from "@govtech/simulador";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { AuthSqlLive } from "./auth.ts";
import { ConfigConsolaLive } from "./catalogo.ts";
import { DatosDemoLive, conSemilla, crearServidor } from "./servidor.ts";

/**
 * Shared PostgreSQL database for catalog, simulator, and Better Auth: HorizonDB when
 * `CATALOGO_DATABASE_URL` is set (load the catalog seed with `bun run catalogo:cargar`); otherwise
 * an in-memory PGlite database loaded with the seed and the demo data on every start, so it never
 * competes with the CLI for `.datos/catalogo`.
 */
const usaAzure = usaHorizonDb();
const baseDatos: Layer.Layer<SqlClient.SqlClient, unknown> = usaAzure
  ? BaseDatosAzure
  : conSemilla(BaseDatosLocal());

const port = Number(process.env.PORT ?? 3001);

/**
 * The Cuidadores catalog MCP server is mounted on this same process at `/mcp`, reading live from
 * PostgreSQL (HorizonDB or PGlite). Point the assistant at it unless overridden in the environment.
 */
if ((process.env["CATALOGO_MCP_URL"] ?? "").trim() === "") {
  process.env["CATALOGO_MCP_URL"] = `http://localhost:${port}/mcp`;
}

const { handler, dispose } = crearServidor(
  baseDatos,
  ConfigConsolaLive,
  SimuladorLive,
  AuthSqlLive(),
  usaAzure ? Layer.empty : DatosDemoLive,
);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on ${server.url.href}`);
console.log(`Catalog MCP (Streamable HTTP) listening on ${server.url.href}mcp`);
console.log(
  `Database (catalog + auth): ${usaAzure ? "Azure HorizonDB (PostgreSQL)" : "in-memory PGlite (PostgreSQL) with repository seed"}`,
);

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
