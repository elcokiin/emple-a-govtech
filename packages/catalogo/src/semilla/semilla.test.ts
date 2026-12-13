import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "../contenido-repo.ts";
import { ejecutar } from "../prueba-base.ts";
import { importarSemilla } from "./importar.ts";

const carpeta = resolve(import.meta.dirname, "../../semilla");

const leerSemilla = async (): Promise<ReadonlyArray<unknown>> => {
  const archivos = (await readdir(carpeta)).filter((nombre) => nombre.endsWith(".json")).toSorted();
  const lotes = await Promise.all(
    archivos.map(async (nombre): Promise<ReadonlyArray<unknown>> => {
      const datos: unknown = JSON.parse(await readFile(join(carpeta, nombre), "utf8"));
      return Array.isArray(datos) ? datos : [];
    }),
  );
  return lotes.flat();
};

describe("seed in packages/catalogo/semilla", () => {
  it("is valid as a whole and loads, publishing only what is reviewed", async () => {
    const entradas = await leerSemilla();
    const { resumen, protocolos } = await ejecutar(
      Effect.gen(function* () {
        const resumen = yield* importarSemilla(entradas);
        const repo = yield* ContenidoRepo;
        return { resumen, protocolos: yield* repo.listarPublicados({ tipo: "protocolo" }) };
      }),
    );
    const revisadas = entradas.filter(Schema.is(Schema.Struct({ revisado: Schema.Literal(true) })));

    expect(resumen.insertados.length).toBe(entradas.length);
    expect(resumen.publicados.length).toBe(revisadas.length);
    expect(protocolos.length).toBeLessThanOrEqual(resumen.publicados.length);
  });
});
