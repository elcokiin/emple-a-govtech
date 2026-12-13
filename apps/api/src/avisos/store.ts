import { PreferenciaAvisos } from "@govtech/domain/avisos";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

/**
 * Where the opt-in lives. The demo uses one process-local map; a real deployment swaps this
 * layer for D1 or KV without touching the handlers. The contract is only `obtener`/`guardar`.
 */
export interface AlmacenAvisos {
  readonly obtener: (telefono: string) => Effect.Effect<Option.Option<PreferenciaAvisos>>;
  readonly guardar: (telefono: string, preferencia: PreferenciaAvisos) => Effect.Effect<void>;
}

export class AvisosStore extends Context.Service<AvisosStore, AlmacenAvisos>()(
  "@govtech/api/AvisosStore",
) {}

/** One map per process. Tests get a fresh one because each handler builds the layer again. */
export const AvisosStoreLive = Layer.sync(AvisosStore, () => {
  const preferencias = new Map<string, PreferenciaAvisos>();

  return {
    obtener: (telefono) => Effect.sync(() => Option.fromUndefinedOr(preferencias.get(telefono))),
    guardar: (telefono, preferencia) =>
      Effect.sync(() => {
        preferencias.set(telefono, preferencia);
      }),
  };
});
