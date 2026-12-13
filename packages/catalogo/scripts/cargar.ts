/**
 * `bun run catalogo:cargar [carpeta]`: migrates the catalog database, refreshes the master data and
 * loads every `*.json` seed file under `carpeta` (default: `semilla`).
 *
 * Target database: HorizonDB when `CATALOGO_DATABASE_URL` is set (environment or root `.env`),
 * otherwise a local PGlite database in `.datos/catalogo` at the repository root.
 */
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import type * as SqlClient from "effect/sql/SqlClient";
import type { SqlError } from "effect/sql/SqlError";
import type * as Config from "effect/Config";
import { BaseDatosAzure, BaseDatosLocal } from "../src/base-datos.ts";
import { ContenidoRepoLive } from "../src/contenido-repo.ts";
import { sembrarMaestros } from "../src/maestros.ts";
import { migrar } from "../src/migraciones/index.ts";
import { ArchivoSemilla, SemillaInvalida } from "../src/semilla/esquema.ts";
import { importarSemilla } from "../src/semilla/importar.ts";

const raiz = resolve(import.meta.dirname, "../../..");
const carpeta = resolve(import.meta.dirname, "..", process.argv[2] ?? "semilla");
const usaAzure = (process.env["CATALOGO_DATABASE_URL"] ?? "") !== "";

const archivosJson = async (directorio: string): Promise<ReadonlyArray<string>> => {
  const entradas = await readdir(directorio, { withFileTypes: true });
  const anidados = await Promise.all(
    entradas.map((entrada) => {
      const ruta = join(directorio, entrada.name);
      if (entrada.isDirectory()) {
        return archivosJson(ruta);
      }
      return Promise.resolve(entrada.name.endsWith(".json") ? [ruta] : []);
    }),
  );
  return anidados.flat().toSorted();
};

const leerSemilla = Effect.gen(function* () {
  const rutas = yield* Effect.promise(() => archivosJson(carpeta));
  const lotes = yield* Effect.forEach(rutas, (ruta) =>
    Effect.gen(function* () {
      const texto = yield* Effect.promise(() => readFile(ruta, "utf8"));
      const datos = yield* Effect.try({
        try: (): unknown => JSON.parse(texto),
        catch: () => new SemillaInvalida({ errores: [`${ruta}: no es JSON válido`] }),
      });
      return yield* Schema.decodeUnknownEffect(ArchivoSemilla)(datos).pipe(
        Effect.mapError(
          () => new SemillaInvalida({ errores: [`${ruta}: debe ser una lista de entradas`] }),
        ),
      );
    }),
  );
  return { rutas, entradas: lotes.flat() };
});

const programa = Effect.gen(function* () {
  console.log(
    `Base de datos: ${usaAzure ? "HorizonDB (CATALOGO_DATABASE_URL)" : "PGlite local en .datos/catalogo"}`,
  );
  const migradas = yield* migrar;
  console.log(
    `Migraciones aplicadas: ${migradas.length === 0 ? "ninguna pendiente" : migradas.map(([, nombre]) => nombre).join(", ")}`,
  );
  yield* sembrarMaestros;
  const { rutas, entradas } = yield* leerSemilla;
  console.log(`Semilla: ${entradas.length} entradas en ${rutas.length} archivos de ${carpeta}`);
  const resumen = yield* importarSemilla(entradas);
  console.log(
    `Insertados: ${resumen.insertados.length} · Actualizados: ${resumen.actualizados.length} · Publicados: ${resumen.publicados.length} · Sin cambios: ${resumen.sinCambios.length}`,
  );
});

const carpetaLocal = join(raiz, ".datos", "catalogo");
if (!usaAzure) {
  await mkdir(carpetaLocal, { recursive: true });
}
const baseDatos: Layer.Layer<SqlClient.SqlClient, SqlError | Config.ConfigError> = usaAzure
  ? BaseDatosAzure
  : BaseDatosLocal(carpetaLocal);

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
