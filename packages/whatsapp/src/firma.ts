import * as Effect from "effect/Effect";

function hexABytes(hex: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[0-9a-f]{64}$/iu.test(hex)) {
    return undefined;
  }

  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Verifies `X-Webhook-Signature` over the raw request bytes before any parsing.
 * `crypto.subtle.verify` compares in constant time, and the same code runs in Bun and Workers.
 */
export function verificarFirma(
  secreto: string,
  cuerpo: string,
  firma: string,
): Effect.Effect<boolean> {
  return Effect.tryPromise({
    try: async () => {
      const firmaBytes = hexABytes(firma);
      if (firmaBytes === undefined) {
        return false;
      }

      const codificador = new TextEncoder();
      const clave = await crypto.subtle.importKey(
        "raw",
        codificador.encode(secreto),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
      );
      return await crypto.subtle.verify("HMAC", clave, firmaBytes, codificador.encode(cuerpo));
    },
    catch: () => new Error("No se pudo verificar la firma."),
  }).pipe(Effect.orElseSucceed(() => false));
}
