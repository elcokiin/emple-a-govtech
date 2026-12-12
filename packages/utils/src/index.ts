/** Joins a base URL and a path without producing duplicate or missing slashes. */
export function joinUrl(baseUrl: string, path: string): string {
  if (path.length === 0) {
    return baseUrl;
  }
  if (baseUrl.length === 0) {
    return path.startsWith("/") ? path : `/${path}`;
  }

  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

/** Formats an ISO timestamp for display, falling back to the raw value when it is invalid. */
export function formatTimestamp(isoTimestamp: string, locale = "en-US"): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export { esPedidoDeBaja, textoDeAviso } from "./avisos.ts";
export { MINIMO_RESPUESTAS, resumenEncuestas } from "./encuestas.ts";
export type { ResumenEncuestas } from "./encuestas.ts";
export { ocultarDatosPersonales } from "./ocultar-datos.ts";
export { fusionarSegmento } from "./segmentos.ts";
