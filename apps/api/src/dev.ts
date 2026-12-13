import { BaseDatosAzure, BaseDatosLocal } from "@govtech/catalogo";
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
const usaAzure = (process.env["CATALOGO_DATABASE_URL"] ?? "") !== "";
const baseDatos: Layer.Layer<SqlClient.SqlClient, unknown> = usaAzure
  ? BaseDatosAzure
  : conSemilla(BaseDatosLocal());

const { handler, dispose } = crearServidor(
  baseDatos,
  ConfigConsolaLive,
  SimuladorLive,
  AuthSqlLive(),
  usaAzure ? Layer.empty : DatosDemoLive,
);
const port = Number(process.env.PORT ?? 3001);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on ${server.url.href}`);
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
