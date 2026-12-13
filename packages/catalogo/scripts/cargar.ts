/**
 * `bun run catalogo:cargar [carpeta]`: migrates the catalog database, refreshes the master data and
 * loads every `*.json` seed file under `carpeta` (default: `semilla`).
 *
 * Target database: HorizonDB when `CATALOGO_DATABASE_URL` is set (environment or root `.env`),
 * otherwise a local PGlite database in `.datos/catalogo` at the repository root. PGlite allows one
 * process per folder: do not run this while another process uses `.datos/catalogo`.
 */
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import * as Cause from "effect/Cause";
import type * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import type * as SqlClient from "effect/sql/SqlClient";
import type { SqlError } from "effect/sql/SqlError";
import { BaseDatosAzure, BaseDatosLocal } from "../src/base-datos.ts";
import { ContenidoRepoLive } from "../src/contenido-repo.ts";
import { prepararCatalogo } from "../src/semilla/carpeta.ts";

const raiz = resolve(import.meta.dirname, "../../..");
const carpeta = resolve(import.meta.dirname, "..", process.argv[2] ?? "semilla");
const usaAzure = (process.env["CATALOGO_DATABASE_URL"] ?? "") !== "";
const carpetaLocal = join(raiz, ".datos", "catalogo");

if (!usaAzure) {
  await mkdir(carpetaLocal, { recursive: true });
}
const baseDatos: Layer.Layer<SqlClient.SqlClient, SqlError | Config.ConfigError> = usaAzure
  ? BaseDatosAzure
  : BaseDatosLocal(carpetaLocal);

const programa = Effect.gen(function* () {
  console.log(
    `Base de datos: ${usaAzure ? "HorizonDB (CATALOGO_DATABASE_URL)" : "PGlite local en .datos/catalogo"}`,
  );
  const { migradas, rutas, entradas, resumen } = yield* prepararCatalogo(carpeta);
  console.log(
    `Migraciones aplicadas: ${migradas.length === 0 ? "ninguna pendiente" : migradas.map(([, nombre]) => nombre).join(", ")}`,
  );
  console.log(`Semilla: ${entradas} entradas en ${rutas.length} archivos de ${carpeta}`);
  console.log(
    `Insertados: ${resumen.insertados.length} · Actualizados: ${resumen.actualizados.length} · Publicados: ${resumen.publicados.length} · Sin cambios: ${resumen.sinCambios.length}`,
  );
});

const salida = await Effect.runPromiseExit(
  programa.pipe(
    Effect.catchTag("SemillaInvalida", (error) =>
      Effect.sync(() => {
        console.error("La semilla no se cargó. Nada se escribió:");
        for (const mensaje of error.errores) {
          console.error(`  - ${mensaje}`);
        }
        process.exitCode = 1;
      }),
    ),
    Effect.provide(ContenidoRepoLive.pipe(Layer.provideMerge(baseDatos))),
  ),
);

if (Exit.isFailure(salida)) {
  console.error(Cause.pretty(salida.cause));
  process.exitCode = 1;
}
