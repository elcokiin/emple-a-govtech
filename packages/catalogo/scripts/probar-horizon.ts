/**
 * Creates the application user in HorizonDB and tests its connection. Run from the repository root:
 *
 *   bun --env-file=.env packages/catalogo/scripts/probar-horizon.ts          (create and test)
 *   bun --env-file=.env packages/catalogo/scripts/probar-horizon.ts probar   (only test)
 *
 * `HORIZON_ADMIN_URL` is the administrator connection (only needed to create). The new user's
 * connection is saved in `.env` as `CATALOGO_DATABASE_URL`, the variable the app reads, so from then
 * on `bun run dev` uses HorizonDB. Passwords are never printed.
 */
import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as PgClient from "@effect/sql-pg/PgClient";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Redacted from "effect/Redacted";
import * as SqlClient from "effect/sql/SqlClient";

const USUARIO = "catalogo_app";
const archivoEnv = resolve(import.meta.dirname, "../../../.env");

const conectado = (url: string) =>
  PgClient.layer({ url: Redacted.make(url), ssl: true, maxConnections: 1 });

const probar = (url: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [fila] = yield* sql<{ readonly usuario: string; readonly base: string }>`
      SELECT current_user::text AS usuario, current_database()::text AS base`;
    console.log(`Conexión correcta: usuario "${fila?.usuario}", base "${fila?.base}".`);
  }).pipe(Effect.provide(conectado(url)));

/** Letters and digits only, so it is safe inside a URL and a SQL literal. */
const nuevaClave = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (byte) => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[byte % 56],
  ).join("");

const crear = (urlAdmin: string) =>
  Effect.gen(function* () {
    const url = new URL(urlAdmin);
    const base = decodeURIComponent(url.pathname.slice(1)) || "postgres";
    const clave = nuevaClave();

    yield* Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const existe = yield* sql`SELECT 1 FROM pg_roles WHERE rolname = ${USUARIO}`;
      if (existe.length > 0) {
        return yield* Effect.die(
          new Error(`El usuario ${USUARIO} ya existe. No se cambió su contraseña.`),
        );
      }
      const nombreBase = `"${base.replaceAll('"', '""')}"`;
      yield* sql.unsafe(`CREATE ROLE ${USUARIO} LOGIN PASSWORD '${clave}'`);
      yield* sql.unsafe(`GRANT CONNECT, CREATE ON DATABASE ${nombreBase} TO ${USUARIO}`);
      yield* sql.unsafe(`GRANT USAGE, CREATE ON SCHEMA public TO ${USUARIO}`);
      console.log(`Usuario "${USUARIO}" creado en la base "${base}".`);
    }).pipe(Effect.provide(conectado(urlAdmin)));

    url.username = USUARIO;
    url.password = clave;
    url.pathname = `/${encodeURIComponent(base)}`;
    yield* Effect.promise(() => appendFile(archivoEnv, `\nCATALOGO_DATABASE_URL=${url.href}\n`));
    console.log("La conexión del usuario quedó en .env como CATALOGO_DATABASE_URL.");
    yield* probar(url.href);
  });

const soloProbar = process.argv[2] === "probar";
const nombre = soloProbar ? "CATALOGO_DATABASE_URL" : "HORIZON_ADMIN_URL";
const url = process.env[nombre] ?? "";

if (url === "") {
  console.error(`Falta ${nombre} en .env.`);
  process.exit(1);
}
if (!soloProbar && (process.env["CATALOGO_DATABASE_URL"] ?? "") !== "") {
  console.error('Ya hay CATALOGO_DATABASE_URL en .env. Para probarla agrega "probar" al comando.');
  process.exit(1);
}

const resultado = await Effect.runPromiseExit(soloProbar ? probar(url) : crear(url));

if (Exit.isFailure(resultado)) {
  console.error(Cause.pretty(resultado.cause));
  process.exit(1);
}
