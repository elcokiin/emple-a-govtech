const PALABRAS_DE_BAJA = new Set(["salir", "baja", "stop", "cancelar", "no mas avisos"]);

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * The WhatsApp reminder text. It only takes the link, so it cannot leak a score, feedback or any
 * detail of a practice.
 */
export function textoDeAviso(enlace: string): string {
  return [
    "Hola. Tienes una práctica de 2 minutos lista para hoy.",
    `Entra aquí: ${enlace}`,
    "Si no quieres más avisos, responde SALIR.",
  ].join("\n");
}

/** True when a reply asks to stop the reminders ("SALIR", "Baja", "no más avisos", ...). */
export function esPedidoDeBaja(respuesta: string): boolean {
  const texto = normalizar(respuesta);
  return PALABRAS_DE_BAJA.has(texto) || texto.includes("no mas avisos");
}
