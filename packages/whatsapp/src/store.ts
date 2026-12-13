import type { PreferenciaAvisos } from "@govtech/domain/avisos";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

/**
 * Where the opt-in lives. Local dev uses one process-local map; Cloudflare Workers swaps this
 * layer for KV without touching the handlers. The contract is only `obtener`/`guardar`.
 */
export interface AlmacenAvisos {
  readonly obtener: (identidad: string) => Effect.Effect<Option.Option<PreferenciaAvisos>>;
  readonly guardar: (identidad: string, preferencia: PreferenciaAvisos) => Effect.Effect<void>;
}

export class AvisosStore extends Context.Service<AvisosStore, AlmacenAvisos>()(
  "@govtech/whatsapp/AvisosStore",
) {}

/** One map per process. Tests get a fresh one because each handler builds the layer again. */
export const AvisosStoreLive = Layer.sync(AvisosStore, () => {
  const preferencias = new Map<string, PreferenciaAvisos>();

  return {
    obtener: (identidad) => Effect.sync(() => Option.fromUndefinedOr(preferencias.get(identidad))),
    guardar: (identidad, preferencia) =>
      Effect.sync(() => {
        preferencias.set(identidad, preferencia);
      }),
  };
});
