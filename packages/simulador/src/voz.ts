import { AudioAjeno, AudioNoEncontrado, VozNoDisponible } from "@govtech/domain/simulador";
import type { RespuestaTranscripcionVoz, SesionVoz } from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { CacheAudio, ProveedorVoz, TranscriptorVoz } from "./servicios.ts";
import type { AudioSintetizado } from "./servicios.ts";

/** Audio of a spoken turn lives 10 minutes in process memory; it is never written anywhere. */
export const AUDIO_TTL_MS = 10 * 60 * 1000;
export const AUDIO_MAX_ITEMS = 500;
export const AUDIO_MAX_BYTES = 64 * 1024 * 1024;
/** An audio larger than this is not stored; the turn simply has no audio. */
export const AUDIO_MAX_ITEM_BYTES = 4 * 1024 * 1024;

const VOZ_TOKEN_TTL_MS = 15 * 60 * 1000;

interface EntradaAudio {
  readonly usuarioId: string;
  readonly audio: Uint8Array;
  readonly mimeType: string;
  readonly venceEn: number;
}

export interface OpcionesCacheAudio {
  readonly ahora?: (() => Date) | undefined;
  readonly ttlMs?: number | undefined;
  readonly maxItems?: number | undefined;
  readonly maxBytes?: number | undefined;
  readonly maxItemBytes?: number | undefined;
}

const sumarBytes = (entradas: ReadonlyMap<string, EntradaAudio>): number => {
  let total = 0;
  for (const entrada of entradas.values()) total += entrada.audio.byteLength;
  return total;
};

const purgarVencidos = (
  entradas: ReadonlyMap<string, EntradaAudio>,
  ahora: number,
): ReadonlyMap<string, EntradaAudio> => {
  const vigentes = new Map<string, EntradaAudio>();
  for (const [id, entrada] of entradas) {
    if (entrada.venceEn > ahora) vigentes.set(id, entrada);
  }
  return vigentes;
};

/**
 * In-memory audio cache: random ids, one owner each and a time to live. Insertion order is the
 * eviction order, so the oldest audio is dropped first when the limits are reached.
 */
export const crearCacheAudioLive = (opciones: OpcionesCacheAudio = {}): Layer.Layer<CacheAudio> =>
  Layer.effect(
    CacheAudio,
    Effect.gen(function* () {
      const estado = yield* Ref.make<ReadonlyMap<string, EntradaAudio>>(new Map());
      const ahora = opciones.ahora ?? (() => new Date());
      const ttlMs = opciones.ttlMs ?? AUDIO_TTL_MS;
      const maxItems = opciones.maxItems ?? AUDIO_MAX_ITEMS;
      const maxBytes = opciones.maxBytes ?? AUDIO_MAX_BYTES;
      const maxItemBytes = opciones.maxItemBytes ?? AUDIO_MAX_ITEM_BYTES;

      const guardar = (usuarioId: string, audio: Uint8Array, mimeType: string) =>
        Effect.gen(function* () {
          if (audio.byteLength === 0 || audio.byteLength > maxItemBytes) {
            return null;
          }
          const momento = ahora().getTime();
          const vigentes = new Map(purgarVencidos(yield* Ref.get(estado), momento));
          const id = crypto.randomUUID();
          vigentes.set(id, {
            usuarioId,
            audio,
            mimeType,
            venceEn: momento + ttlMs,
          });
          while (vigentes.size > maxItems || sumarBytes(vigentes) > maxBytes) {
            const masViejo = vigentes.keys().next().value;
            if (masViejo === undefined) break;
            vigentes.delete(masViejo);
          }
          yield* Ref.set(estado, vigentes);
          return id;
        });

      const obtener = (
        id: string,
        usuarioId: string,
      ): Effect.Effect<AudioSintetizado, AudioNoEncontrado | AudioAjeno> =>
        Effect.gen(function* () {
          const entradas = yield* Ref.get(estado);
          const entrada = entradas.get(id);
          if (entrada === undefined) {
            return yield* new AudioNoEncontrado({ id });
          }
          if (entrada.venceEn <= ahora().getTime()) {
            yield* Ref.update(estado, (mapa) => {
              const vigentes = new Map(mapa);
              vigentes.delete(id);
              return vigentes;
            });
            return yield* new AudioNoEncontrado({ id });
          }
          if (entrada.usuarioId !== usuarioId) {
            return yield* new AudioAjeno({ id });
          }
          return { audio: entrada.audio, mimeType: entrada.mimeType };
        });

      return CacheAudio.of({ guardar, obtener });
    }),
  );

/** Process-wide audio cache used by the simulator. */
export const CacheAudioLive = crearCacheAudioLive();

const sesionSimulada = (): SesionVoz => ({
  proveedor: "simulada",
  token: `voz-simulada-${crypto.randomUUID()}`,
  expiraEn: new Date(Date.now() + VOZ_TOKEN_TTL_MS).toISOString(),
  vozId: null,
  simulada: true,
});

/** Offline voice: issues fake credentials and never synthesizes audio. */
export const MockVozLive = Layer.succeed(ProveedorVoz, {
  emitirSesion: () => Effect.succeed(sesionSimulada()),
  sintetizar: () => Effect.succeed(null),
});

export interface ConfigElevenLabs {
  readonly apiKey: string;
  readonly vozId?: string | null | undefined;
  readonly modeloTts?: string | undefined;
  readonly ahora?: (() => Date) | undefined;
}

const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io";
/** MP3 at 64 kb/s: half the bytes of 128 and enough for voice. */
const TTS_FORMATO = "mp3_44100_64";
const TTS_MODELO = "eleven_flash_v2_5";

const TokenElevenLabs = Schema.Struct({ token: Schema.NonEmptyString });

const errorVoz = (motivo: "sin_credencial" | "error") => new VozNoDisponible({ motivo });

const falloDeRed = (motivo: "sin_credencial" | "error") => Effect.fail(errorVoz(motivo));

/**
 * ElevenLabs over its REST API. The key stays on the server; the browser only receives a single-use
 * token that expires in 15 minutes. Every failure is `VozNoDisponible`, and chat always remains.
 */
export const crearElevenLabsVozLive = (config: ConfigElevenLabs): Layer.Layer<ProveedorVoz> =>
  Layer.succeed(ProveedorVoz, {
    emitirSesion: () =>
      Effect.gen(function* () {
        const respuesta = yield* Effect.tryPromise({
          try: () =>
            fetch(`${ELEVENLABS_BASE_URL}/v1/single-use-token/realtime_scribe`, {
              method: "POST",
              headers: { "xi-api-key": config.apiKey },
            }),
          catch: () => errorVoz("error"),
        });
        if (!respuesta.ok) return yield* falloDeRed("error");
        const texto = yield* Effect.tryPromise({
          try: () => respuesta.text(),
          catch: () => errorVoz("error"),
        });
        const cuerpo = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(TokenElevenLabs))(
          texto,
        ).pipe(Effect.mapError(() => errorVoz("sin_credencial")));
        const ahora = config.ahora ?? (() => new Date());
        return {
          proveedor: "elevenlabs",
          token: cuerpo.token,
          expiraEn: new Date(ahora().getTime() + VOZ_TOKEN_TTL_MS).toISOString(),
          vozId: config.vozId ?? null,
          simulada: false,
        } satisfies SesionVoz;
      }),
    sintetizar: (entrada: { readonly texto: string }) =>
      Effect.gen(function* () {
        const vozId = config.vozId ?? null;
        if (vozId === null) return null;
        const respuesta = yield* Effect.tryPromise({
          try: () =>
            fetch(
              `${ELEVENLABS_BASE_URL}/v1/text-to-speech/${encodeURIComponent(vozId)}?output_format=${TTS_FORMATO}`,
              {
                method: "POST",
                headers: {
                  "xi-api-key": config.apiKey,
                  "content-type": "application/json",
                },
                body: JSON.stringify({
                  text: entrada.texto,
                  model_id: config.modeloTts ?? TTS_MODELO,
                }),
              },
            ),
          catch: () => errorVoz("error"),
        });
        if (!respuesta.ok) return yield* falloDeRed("error");
        const bytes = yield* Effect.tryPromise({
          try: () => respuesta.arrayBuffer(),
          catch: () => errorVoz("error"),
        });
        return { audio: new Uint8Array(bytes), mimeType: "audio/mpeg" };
      }).pipe(Effect.orElseSucceed(() => null)),
  });

/** Second transcription pass is optional: without a provider the live transcript stays. */
export const TranscriptorNoopLive = Layer.succeed(TranscriptorVoz, {
  transcribir: () => Effect.succeed<RespuestaTranscripcionVoz>({ texto: null }),
});
