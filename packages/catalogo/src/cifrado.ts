import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

export class CifradoFallido extends Schema.TaggedError<CifradoFallido>()("CifradoFallido", {
  motivo: Schema.String,
}) {}

/** Marks a stored value as encrypted, so it is never shown as if it were plain text. */
const PREFIJO = "enc:v1:";

const aBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const deBase64 = (texto: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0));

/**
 * Encrypts personal data at rest (scope §3.8: the holder of an image authorization, Ley 1581).
 * AES-GCM with a random IV per value.
 */
export class Cifrado extends Context.Service<
  Cifrado,
  {
    readonly cifrar: (texto: string) => Effect.Effect<string, CifradoFallido>;
    readonly descifrar: (guardado: string) => Effect.Effect<string, CifradoFallido>;
    readonly estaCifrado: (guardado: string) => boolean;
  }
>()("@govtech/catalogo/Cifrado") {}

const conClave = (clave: CryptoKey) =>
  Cifrado.of({
    cifrar: (texto) =>
      Effect.tryPromise({
        try: async () => {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const cifrado = await crypto.subtle.encrypt(
            { name: "AES-GCM", iv },
            clave,
            new TextEncoder().encode(texto),
          );
          return `${PREFIJO}${aBase64(iv)}:${aBase64(new Uint8Array(cifrado))}`;
        },
        catch: () => new CifradoFallido({ motivo: "No se pudo cifrar el dato" }),
      }),
    descifrar: (guardado) =>
      Effect.tryPromise({
        try: async () => {
          const [iv = "", datos = ""] = guardado.slice(PREFIJO.length).split(":");
          const claro = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: deBase64(iv) },
            clave,
            deBase64(datos),
          );
          return new TextDecoder().decode(claro);
        },
        catch: () => new CifradoFallido({ motivo: "No se pudo descifrar el dato" }),
      }),
    estaCifrado: (guardado) => guardado.startsWith(PREFIJO),
  });

const importar = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.tryPromise({
    try: () => crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]),
    catch: () => new CifradoFallido({ motivo: "La clave de cifrado no es válida" }),
  });

/**
 * Key from `CATALOGO_CLAVE_CIFRADO` (32 random bytes in base64). Without it, a key is generated for
 * this process only and a warning is logged: fine for the in-memory development database, never
 * for HorizonDB, where data would become unreadable after a restart.
 */
export const CifradoLive = Layer.effect(
  Cifrado,
  Effect.gen(function* () {
    const configurada = yield* Config.option(Config.Redacted("CATALOGO_CLAVE_CIFRADO")).pipe(
      Effect.orElseSucceed(() => Option.none()),
    );
    if (Option.isSome(configurada)) {
      const bytes = deBase64(Redacted.value(configurada.value));
      if (bytes.length !== 32) {
        return yield* new CifradoFallido({
          motivo: "CATALOGO_CLAVE_CIFRADO debe tener 32 bytes en base64",
        });
      }
      return conClave(yield* importar(bytes));
    }
    yield* Effect.logWarning(
      "CATALOGO_CLAVE_CIFRADO no está configurada: se usa una clave temporal (solo desarrollo)",
    );
    return conClave(yield* importar(crypto.getRandomValues(new Uint8Array(32))));
  }),
);

/** A fixed random key, for tests. */
export const CifradoPrueba = Layer.effect(
  Cifrado,
  Effect.map(importar(crypto.getRandomValues(new Uint8Array(32))), conClave),
);
