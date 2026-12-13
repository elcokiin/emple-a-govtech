import { joinUrl } from "@govtech/utils";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "";

/** Full URL for a catalog API path (same origin in dev, `VITE_API_URL` in production). */
export const urlCatalogo = (ruta: string) => joinUrl(apiBaseUrl, ruta);

/** The catalog API did not answer, or answered something the contract does not describe. */
export class ErrorCatalogo extends Schema.TaggedError<ErrorCatalogo>()("ErrorCatalogo", {
  estado: Schema.Number,
  mensaje: Schema.String,
}) {}

const ConMotivo = Schema.Struct({ motivo: Schema.NonEmptyString });

export type UsuarioPrueba = "autor" | "revisor" | "cuidador";

interface Pedido {
  readonly metodo?: "GET" | "POST" | "PUT" | "DELETE" | undefined;
  readonly usuario?: UsuarioPrueba | undefined;
  readonly cuerpo?: string | undefined;
}

const mensajeDe = (estado: number): string => {
  switch (estado) {
    case 401:
      return "Tu sesión venció o no has iniciado sesión. Vuelve a entrar.";
    case 403:
      return "Tu usuario no puede hacer esto.";
    case 404:
      return "No encontramos ese contenido.";
    case 409:
      return "El contenido cambió de estado. Recarga la página.";
    case 422:
      return "Al contenido le falta información obligatoria.";
    default:
      return "El catálogo respondió con un error.";
  }
};

/**
 * Calls the catalog API and decodes the answer with the shared contract schema. In development Vite
 * proxies `/api` to the Bun server; in production `VITE_API_URL` points at the API.
 */
export const pedir = <A, I>(ruta: string, esquema: Schema.Codec<A, I>, pedido: Pedido = {}) =>
  Effect.gen(function* () {
    const headers = new Headers({ "content-type": "application/json" });
    if (pedido.usuario !== undefined) {
      headers.set("x-usuario-prueba", pedido.usuario);
    }
    const init: RequestInit = {
      method: pedido.metodo ?? "GET",
      headers,
      credentials: "include",
    };
    if (pedido.cuerpo !== undefined) {
      init.body = pedido.cuerpo;
    }
    const respuesta = yield* Effect.tryPromise({
      try: () => fetch(joinUrl(apiBaseUrl, ruta), init),
      catch: () =>
        new ErrorCatalogo({ estado: 0, mensaje: "No pudimos conectar con el catálogo." }),
    });
    if (!respuesta.ok) {
      // Domain errors that explain themselves (e.g. "La sesión ya empezó") carry a `motivo`.
      const cuerpo = yield* Effect.promise((): Promise<unknown> =>
        respuesta.json().catch(() => undefined),
      );
      const motivo = Schema.decodeUnknownOption(ConMotivo)(cuerpo);
      return yield* new ErrorCatalogo({
        estado: respuesta.status,
        mensaje: Option.isSome(motivo) ? motivo.value.motivo : mensajeDe(respuesta.status),
      });
    }
    const datos = yield* Effect.tryPromise({
      try: (): Promise<unknown> => respuesta.json(),
      catch: () =>
        new ErrorCatalogo({ estado: respuesta.status, mensaje: "La respuesta no es válida." }),
    });
    return yield* Schema.decodeUnknownEffect(esquema)(datos).pipe(
      Effect.mapError(
        () =>
          new ErrorCatalogo({ estado: respuesta.status, mensaje: "La respuesta no es válida." }),
      ),
    );
  });
