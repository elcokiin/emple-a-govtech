import { BaseDatosAzure, migrar, usaHorizonDb } from "@govtech/catalogo";
import { SimuladorLive } from "@govtech/simulador";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AuthSqlLive, CUENTAS_DEMO } from "./auth.ts";
import { ConfigConsolaLive } from "./catalogo.ts";
import { crearServidor } from "./servidor.ts";

if (!usaHorizonDb()) {
  console.error(
    "Falta CATALOGO_DATABASE_URL válida de PostgreSQL. El servidor de producción no puede iniciar sin base de datos.",
  );
  process.exit(1);
}

const secretoAuth = (process.env["BETTER_AUTH_SECRET"] ?? "").trim();
if (secretoAuth.length < 32) {
  console.error(
    "Falta BETTER_AUTH_SECRET (mínimo 32 caracteres). Configúralo desde Azure Key Vault.",
  );
  process.exit(1);
}

const port = Number(process.env["PORT"] ?? 3001);
const hostname = process.env["HOST"] ?? "0.0.0.0";

if ((process.env["CATALOGO_MCP_URL"] ?? "").trim() === "") {
  process.env["CATALOGO_MCP_URL"] = `http://127.0.0.1:${port}/mcp`;
}

const sembrarDemo = process.env["SEMBRAR_CUENTAS_DEMO"] === "true";

const BaseDatosAzureMigrada = Layer.effectDiscard(
  migrar.pipe(
    Effect.tap((aplicadas) =>
      aplicadas.length > 0
        ? Effect.logInfo(
            `Migraciones aplicadas en PostgreSQL: ${aplicadas.map(([, nombre]) => nombre).join(", ")}`,
          )
        : Effect.logInfo("Esquema de PostgreSQL al día"),
    ),
  ),
).pipe(Layer.provideMerge(BaseDatosAzure));

const { handler, dispose } = crearServidor(
  BaseDatosAzureMigrada,
  ConfigConsolaLive,
  SimuladorLive,
  AuthSqlLive(sembrarDemo ? CUENTAS_DEMO : []),
  Layer.empty,
);

const server = Bun.serve({
  hostname,
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on http://${hostname}:${server.port}/`);
console.log(`Catalog MCP (Streamable HTTP) listening on http://${hostname}:${server.port}/mcp`);
console.log("Database (catalog + auth + avisos): PostgreSQL (Azure)");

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
