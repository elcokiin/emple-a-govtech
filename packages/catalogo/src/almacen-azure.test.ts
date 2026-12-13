import { type ChildProcess, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as Effect from "effect/Effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AlmacenArchivos, almacenAzure, asegurarContenedores } from "./almacen.ts";

/**
 * Real Blob Storage behaviour, against Azurite running in memory on its own port. Azurite's account
 * key below is the public development key from Microsoft's documentation, not a secret.
 */
const PUERTO = 10_091;
const CADENA =
  "DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;" +
  "AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;" +
  `BlobEndpoint=http://127.0.0.1:${PUERTO}/devstoreaccount1;`;

let azurite: ChildProcess | undefined;

const esperarAzurite = async () => {
  for (let intento = 0; intento < 50; intento += 1) {
    const listo = await fetch(`http://127.0.0.1:${PUERTO}/devstoreaccount1?comp=list`).then(
      () => true,
      () => false,
    );
    if (listo) {
      return;
    }
    await new Promise((resolver) => setTimeout(resolver, 200));
  }
  throw new Error("Azurite no arrancó");
};

beforeAll(async () => {
  const paquete = createRequire(import.meta.url).resolve("azurite/package.json");
  azurite = spawn(
    process.execPath,
    [
      join(dirname(paquete), "dist/src/blob/main.js"),
      "--blobHost",
      "127.0.0.1",
      "--blobPort",
      String(PUERTO),
      "--inMemoryPersistence",
      "--silent",
      "--skipApiVersionCheck",
      "--loose",
    ],
    { stdio: "ignore" },
  );
  await esperarAzurite();
  await Effect.runPromise(asegurarContenedores(CADENA));
}, 30_000);

afterAll(() => {
  azurite?.kill();
});

const conAlmacen = <A, E>(programa: Effect.Effect<A, E, AlmacenArchivos>) =>
  Effect.runPromise(programa.pipe(Effect.provide(almacenAzure(CADENA))));

describe("Azure Blob Storage adapter", () => {
  it("lets the browser upload with a write-only URL and read with a read-only URL", async () => {
    const ruta = "material/demo/presentacion.pdf";
    const bytes = new TextEncoder().encode("%PDF-1.4 demostración");
    const { carga, lectura } = await conAlmacen(
      Effect.gen(function* () {
        const almacen = yield* AlmacenArchivos;
        return {
          carga: yield* almacen.urlDeCarga(ruta, "application/pdf"),
          lectura: yield* almacen.urlDeLectura(ruta),
        };
      }),
    );

    const subida = await fetch(carga.url, {
      method: "PUT",
      headers: { "x-ms-blob-type": "BlockBlob", "content-type": "application/pdf" },
      body: bytes,
    });
    const leidoPorServidor = await conAlmacen(
      Effect.gen(function* () {
        const almacen = yield* AlmacenArchivos;
        return yield* almacen.leer(ruta);
      }),
    );
    const descarga = await fetch(lectura.url);

    expect(subida.status).toBe(201);
    expect(new TextDecoder().decode(leidoPorServidor)).toBe("%PDF-1.4 demostración");
    expect(descarga.status).toBe(200);
    expect(await descarga.text()).toBe("%PDF-1.4 demostración");
  });

  it("keeps files private: no reading without a signature or with the upload signature", async () => {
    const ruta = "evidencias/demo/autorizacion.pdf";
    const carga = await conAlmacen(
      Effect.gen(function* () {
        const almacen = yield* AlmacenArchivos;
        yield* almacen.guardar(ruta, new TextEncoder().encode("%PDF-1.4"), "application/pdf");
        return yield* almacen.urlDeCarga(ruta, "application/pdf");
      }),
    );

    const sinFirma = await fetch(carga.url.split("?")[0] ?? "");
    const conFirmaDeCarga = await fetch(carga.url);

    expect([403, 404]).toContain(sinFirma.status);
    expect(conFirmaDeCarga.status).toBe(403);
  });
});
