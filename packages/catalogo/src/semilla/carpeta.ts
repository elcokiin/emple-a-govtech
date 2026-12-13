import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { sembrarMaestros } from "../maestros.ts";
import { migrar } from "../migraciones/index.ts";
import { ArchivoSemilla, SemillaInvalida } from "./esquema.ts";
import { importarSemilla } from "./importar.ts";

/** The seed that ships with the repository: `packages/catalogo/semilla`. */
export const CARPETA_SEMILLA = resolve(import.meta.dirname, "../../semilla");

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

/** Every entry of every `*.json` file under `carpeta`, in file name order. */
export const leerCarpetaSemilla = (carpeta: string) =>
  Effect.gen(function* () {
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

/** Migrates, refreshes the master data and loads the seed in `carpeta`. */
export const prepararCatalogo = (carpeta: string = CARPETA_SEMILLA) =>
  Effect.gen(function* () {
    const migradas = yield* migrar;
    yield* sembrarMaestros;
    const { rutas, entradas } = yield* leerCarpetaSemilla(carpeta);
    const resumen = yield* importarSemilla(entradas);
    return { migradas, rutas, entradas: entradas.length, resumen };
  });
