import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export class ArchivoAusente extends Schema.TaggedError<ArchivoAusente>()("ArchivoAusente", {
  ruta: Schema.String,
}) {}

/**
 * Where catalog files live: teaching material and permit evidence. Paths are private: the app
 * never links to them, it serves them through the API to people who may read them. The Azure Blob
 * Storage adapter comes with C8; until then files live in memory.
 */
export class AlmacenArchivos extends Context.Service<
  AlmacenArchivos,
  {
    readonly guardar: (ruta: string, bytes: Uint8Array) => Effect.Effect<void>;
    readonly leer: (ruta: string) => Effect.Effect<Uint8Array, ArchivoAusente>;
  }
>()("@govtech/catalogo/AlmacenArchivos") {}

/** Files in memory, for local development and tests. They disappear with the process. */
export const AlmacenMemoria = Layer.sync(AlmacenArchivos, () => {
  const archivos = new Map<string, Uint8Array>();
  return AlmacenArchivos.of({
    guardar: (ruta, bytes) => Effect.sync(() => void archivos.set(ruta, bytes)),
    leer: (ruta) => {
      const bytes = archivos.get(ruta);
      return bytes === undefined
        ? Effect.fail(new ArchivoAusente({ ruta }))
        : Effect.succeed(bytes);
    },
  });
});
