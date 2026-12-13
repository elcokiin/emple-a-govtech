import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

export class ArchivoAusente extends Schema.TaggedError<ArchivoAusente>()("ArchivoAusente", {
  ruta: Schema.String,
}) {}

/** A short-lived signed URL and when it stops working. */
export interface UrlFirmada {
  readonly url: string;
  readonly expiraEn: string;
}

/** How long signed URLs last (scope §4: about 15 minutes). */
export const MINUTOS_URL_FIRMADA = 15;

/**
 * Where catalog files live: teaching material and permit evidence. Every path starts with its
 * container (`material/…` or `evidencias/…`). Nothing is public: the browser only gets short-lived
 * signed URLs, to upload one file or to read it.
 */
export class AlmacenArchivos extends Context.Service<
  AlmacenArchivos,
  {
    readonly guardar: (ruta: string, bytes: Uint8Array, mime: string) => Effect.Effect<void>;
    readonly leer: (ruta: string) => Effect.Effect<Uint8Array, ArchivoAusente>;
    readonly borrar: (ruta: string) => Effect.Effect<void>;
    /** Write-only URL for one upload of `mime` content. */
    readonly urlDeCarga: (ruta: string, mime: string) => Effect.Effect<UrlFirmada>;
    /** Read-only URL. */
    readonly urlDeLectura: (ruta: string) => Effect.Effect<UrlFirmada>;
  }
>()("@govtech/catalogo/AlmacenArchivos") {}

const expiracion = () => new Date(Date.now() + MINUTOS_URL_FIRMADA * 60_000);

/**
 * Files in memory, for tests. Signed URLs are placeholders (`memoria://`): a test "uploads" with
 * `guardar`, as the browser would with the real URL.
 */
export const AlmacenMemoria = Layer.sync(AlmacenArchivos, () => {
  const archivos = new Map<string, Uint8Array>();
  const firmada = (ruta: string, permiso: string) =>
    Effect.sync(() => ({
      url: `memoria://${ruta}?permiso=${permiso}`,
      expiraEn: expiracion().toISOString(),
    }));
  return AlmacenArchivos.of({
    guardar: (ruta, bytes) => Effect.sync(() => void archivos.set(ruta, bytes)),
    leer: (ruta) => {
      const bytes = archivos.get(ruta);
      return bytes === undefined
        ? Effect.fail(new ArchivoAusente({ ruta }))
        : Effect.succeed(bytes);
    },
    borrar: (ruta) => Effect.sync(() => void archivos.delete(ruta)),
    urlDeCarga: (ruta) => firmada(ruta, "escritura"),
    urlDeLectura: (ruta) => firmada(ruta, "lectura"),
  });
});

/** Splits `material/a/b.pdf` into the container `material` and the blob `a/b.pdf`. */
const partes = (ruta: string) => {
  const [contenedor = "", ...resto] = ruta.split("/");
  return { contenedor, blob: resto.join("/") };
};

/** Azure Blob Storage (or Azurite) from a connection string with an account key. */
export const almacenAzure = (cadenaConexion: string) =>
  Layer.sync(AlmacenArchivos, () => {
    const servicio = BlobServiceClient.fromConnectionString(cadenaConexion);
    const cliente = (ruta: string) => {
      const { contenedor, blob } = partes(ruta);
      return servicio.getContainerClient(contenedor).getBlockBlobClient(blob);
    };
    const firmar = (ruta: string, permisos: string) =>
      Effect.promise(async () => {
        const expiraEn = expiracion();
        const url = await cliente(ruta).generateSasUrl({
          permissions: BlobSASPermissions.parse(permisos),
          expiresOn: expiraEn,
        });
        return { url, expiraEn: expiraEn.toISOString() };
      });

    return AlmacenArchivos.of({
      guardar: (ruta, bytes, mime) =>
        Effect.promise(() =>
          cliente(ruta).uploadData(bytes, { blobHTTPHeaders: { blobContentType: mime } }),
        ).pipe(Effect.asVoid),
      leer: (ruta) =>
        Effect.tryPromise({
          try: async () => new Uint8Array(await cliente(ruta).downloadToBuffer()),
          catch: () => new ArchivoAusente({ ruta }),
        }),
      borrar: (ruta) => Effect.promise(() => cliente(ruta).deleteIfExists()).pipe(Effect.asVoid),
      urlDeCarga: (ruta) => firmar(ruta, "cw"),
      urlDeLectura: (ruta) => firmar(ruta, "r"),
    });
  });

/** Creates the private containers if they do not exist yet (Azurite starts empty). */
export const asegurarContenedores = (cadenaConexion: string) =>
  Effect.promise(async () => {
    const servicio = BlobServiceClient.fromConnectionString(cadenaConexion);
    for (const nombre of ["material", "evidencias"]) {
      await servicio.getContainerClient(nombre).createIfNotExists();
    }
  });

/**
 * Azure Blob Storage when `CATALOGO_STORAGE_CONNECTION_STRING` is set (Azure or Azurite);
 * otherwise files stay in memory for this process.
 */
export const AlmacenLive = Layer.unwrap(
  Effect.gen(function* () {
    const cadena = yield* Config.option(Config.Redacted("CATALOGO_STORAGE_CONNECTION_STRING")).pipe(
      Effect.orElseSucceed(() => Option.none<Redacted.Redacted<string>>()),
    );
    if (Option.isNone(cadena)) {
      yield* Effect.logWarning(
        "CATALOGO_STORAGE_CONNECTION_STRING no está configurada: los archivos quedan en memoria",
      );
      return AlmacenMemoria;
    }
    return almacenAzure(Redacted.value(cadena.value));
  }),
);
