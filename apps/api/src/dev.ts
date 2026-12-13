import { BaseDatosAzure, BaseDatosLocal } from "@govtech/catalogo";
import * as Context from "effect/Context";
import type * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import { conSemilla, conSesionesDemo, crearServidor } from "./servidor.ts";

/**
 * Catalog database: HorizonDB when `CATALOGO_DATABASE_URL` is set (load it with
 * `bun run catalogo:cargar`); otherwise an in-memory PGlite database loaded with the seed and the
 * demo sessions on every start, so it never competes with the CLI for `.datos/catalogo`.
 */
const usaAzure = (process.env["CATALOGO_DATABASE_URL"] ?? "") !== "";
const baseDatos: Layer.Layer<SqlClient.SqlClient, unknown> = usaAzure
  ? BaseDatosAzure
  : conSesionesDemo(conSemilla(BaseDatosLocal()));
const { handler, dispose } = crearServidor(baseDatos);
const port = Number(process.env.PORT ?? 3001);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on ${server.url.href}`);
console.log(
  `Catalog database: ${usaAzure ? "HorizonDB" : "in-memory PGlite with the repository seed"}`,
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
