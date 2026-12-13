import { PgClient } from "@effect/sql-pg";
import { PgliteClient } from "@effect/sql-pglite";
import * as Config from "effect/Config";
import * as String from "effect/String";

/**
 * Postgres in process (PGlite) for local development and tests. Without `dataDir` the database
 * lives in memory and disappears with the process; with it, data persists in that folder.
 */
export const BaseDatosLocal = (dataDir?: string) =>
  PgliteClient.layer(
    dataDir === undefined
      ? { transformResultNames: String.snakeToCamel }
      : { dataDir, transformResultNames: String.snakeToCamel },
  );

/**
 * True only when `CATALOGO_DATABASE_URL` parses as a PostgreSQL URL. A stray value in `.env` (a
 * token, a truncated string) counts as unset, so startup falls back to local PGlite instead of
 * failing with "PgConnection: Invalid connection URL".
 */
export const usaHorizonDb = (): boolean => {
  const crudo = (process.env["CATALOGO_DATABASE_URL"] ?? "").trim();
  if (crudo === "") {
    return false;
  }
  try {
    const { protocol } = new URL(crudo);
    if (protocol === "postgres:" || protocol === "postgresql:") {
      return true;
    }
  } catch {
    // Falls through to the warning below.
  }
  console.warn(
    "CATALOGO_DATABASE_URL no es una URL de PostgreSQL válida; se usa PGlite local en memoria.",
  );
  return false;
};

/**
 * HorizonDB (PostgreSQL 17) in Azure. The connection URL comes from `CATALOGO_DATABASE_URL`, read
 * from the environment or `.env`, never from the repository. TLS is required.
 */
export const BaseDatosAzure = PgClient.layerConfig({
  url: Config.Redacted("CATALOGO_DATABASE_URL"),
  ssl: Config.succeed(true),
  maxConnections: Config.succeed(5),
  transformResultNames: Config.succeed(String.snakeToCamel),
});
