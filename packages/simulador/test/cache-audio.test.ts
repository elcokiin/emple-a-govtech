import { AudioAjeno, AudioNoEncontrado } from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { CacheAudio } from "../src/servicios.ts";
import type { OpcionesCacheAudio } from "../src/voz.ts";
import { AUDIO_TTL_MS, crearCacheAudioLive } from "../src/voz.ts";

const audio = new Uint8Array([1, 2, 3, 4]);

const ejecutar = <A, E>(
  programa: Effect.Effect<A, E, CacheAudio>,
  opciones: OpcionesCacheAudio = {},
): Promise<A> => Effect.runPromise(programa.pipe(Effect.provide(crearCacheAudioLive(opciones))));

describe("CacheAudio", () => {
  it("expires an audio after its time to live", async () => {
    let ahora = new Date("2026-01-01T00:00:00.000Z");
    const error = await ejecutar(
      Effect.gen(function* () {
        const cache = yield* CacheAudio;
        const id = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        if (id === null) throw new Error("El audio no se guardó");
        ahora = new Date(ahora.getTime() + AUDIO_TTL_MS + 1);
        return yield* cache.obtener(id, "persona-1").pipe(Effect.flip);
      }),
      { ahora: () => new Date(ahora), ttlMs: AUDIO_TTL_MS },
    );

    expect(error).toBeInstanceOf(AudioNoEncontrado);
  });

  it("returns AudioAjeno to another person and AudioNoEncontrado for an unknown id", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const cache = yield* CacheAudio;
        const id = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        if (id === null) throw new Error("El audio no se guardó");
        const ajeno = yield* cache.obtener(id, "persona-2").pipe(Effect.flip);
        const ausente = yield* cache.obtener("no-existe", "persona-1").pipe(Effect.flip);
        const propio = yield* cache.obtener(id, "persona-1");
        return { ajeno, ausente, propio };
      }),
    );

    expect(resultado.ajeno).toBeInstanceOf(AudioAjeno);
    expect(resultado.ausente).toBeInstanceOf(AudioNoEncontrado);
    expect(resultado.propio.audio).toEqual(audio);
    expect(resultado.propio.mimeType).toBe("audio/mpeg");
  });

  it("evicts the oldest audio when the item limit is reached", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const cache = yield* CacheAudio;
        const primero = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        const segundo = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        const tercero = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        if (primero === null || segundo === null || tercero === null) {
          throw new Error("El audio no se guardó");
        }
        return {
          primero: yield* cache.obtener(primero, "persona-1").pipe(Effect.flip),
          segundo: yield* cache.obtener(segundo, "persona-1"),
          tercero: yield* cache.obtener(tercero, "persona-1"),
        };
      }),
      { maxItems: 2 },
    );

    expect(resultado.primero).toBeInstanceOf(AudioNoEncontrado);
    expect(resultado.segundo.audio).toEqual(audio);
    expect(resultado.tercero.audio).toEqual(audio);
  });

  it("does not store empty audio or an audio over the item limit", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const cache = yield* CacheAudio;
        return {
          vacio: yield* cache.guardar("persona-1", new Uint8Array(), "audio/mpeg"),
          grande: yield* cache.guardar("persona-1", new Uint8Array([1, 2, 3, 4, 5]), "audio/mpeg"),
          justo: yield* cache.guardar("persona-1", audio, "audio/mpeg"),
        };
      }),
      { maxItemBytes: audio.byteLength },
    );

    expect(resultado.vacio).toBeNull();
    expect(resultado.grande).toBeNull();
    expect(resultado.justo).not.toBeNull();
  });

  it("evicts by total bytes as well", async () => {
    const error = await ejecutar(
      Effect.gen(function* () {
        const cache = yield* CacheAudio;
        const primero = yield* cache.guardar("persona-1", audio, "audio/mpeg");
        if (primero === null) throw new Error("El audio no se guardó");
        yield* cache.guardar("persona-1", audio, "audio/mpeg");
        yield* cache.guardar("persona-1", audio, "audio/mpeg");
        return yield* cache.obtener(primero, "persona-1").pipe(Effect.flip);
      }),
      { maxBytes: audio.byteLength * 2 },
    );

    expect(error).toBeInstanceOf(AudioNoEncontrado);
  });
});
