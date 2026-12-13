import * as Effect from "effect/Effect";

/** Namespace of catalog ids (a fixed random UUID). Changing it changes every seeded id. */
export const ESPACIO_CATALOGO = "0b6f8f3e-5c1a-4d7e-9a2b-3c4d5e6f7a8b";

const aBytes = (uuid: string): Uint8Array =>
  Uint8Array.from(uuid.replaceAll("-", "").match(/../gu) ?? [], (par) => Number.parseInt(par, 16));

const aTexto = (bytes: Uint8Array): string => {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};

/**
 * RFC 9562 UUID version 5 of `nombre` in the namespace `espacio`. The same seed entry gets the same
 * id in every database (local, tests, HorizonDB), so other parts of the product can rely on it.
 */
export const uuidV5 = (espacio: string, nombre: string): Effect.Effect<string> =>
  Effect.promise(async () => {
    const bytesEspacio = aBytes(espacio);
    const texto = new TextEncoder().encode(nombre);
    const entrada = new Uint8Array(bytesEspacio.length + texto.length);
    entrada.set(bytesEspacio);
    entrada.set(texto, bytesEspacio.length);
    const resumen = new Uint8Array(await crypto.subtle.digest("SHA-1", entrada)).slice(0, 16);
    resumen[6] = ((resumen[6] ?? 0) & 0x0f) | 0x50;
    resumen[8] = ((resumen[8] ?? 0) & 0x3f) | 0x80;
    return aTexto(resumen);
  });

/** Id of one version of a seeded content. */
export const idDeContenido = (codigo: string, version: number) =>
  uuidV5(ESPACIO_CATALOGO, `contenido:${codigo}:v${version}`);

/** Id of a record derived from a content, such as its publication review. */
export const idDerivado = (nombre: string) => uuidV5(ESPACIO_CATALOGO, nombre);
