const PALABRAS_DE_BAJA = new Set(["salir", "baja", "stop", "cancelar", "no mas avisos"]);

function normalizarTexto(texto: string): string {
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

/** The fixed confirmation sent when someone asks to stop the reminders. */
export function textoDeBaja(): string {
  return "Listo. No te enviaremos más avisos. Si quieres practicar, entra al entrenador cuando quieras.";
}

/** True when a reply asks to stop the reminders ("SALIR", "Baja", "no más avisos", ...). */
export function esPedidoDeBaja(respuesta: string): boolean {
  const texto = normalizarTexto(respuesta);
  return PALABRAS_DE_BAJA.has(texto) || texto.includes("no mas avisos");
}

/**
 * Canonical E.164 form for a typed number: keeps a single leading `+`, drops spaces, dots,
 * parentheses and dashes, and turns `00` into `+`. It does not decide whether the number exists.
 */
export function normalizarTelefono(telefono: string): string {
  const limpio = telefono.trim().replace(/[\s().-]/gu, "");
  return limpio.startsWith("00") ? `+${limpio.slice(2)}` : limpio;
}

/** True when the number already has the E.164 shape the contract requires. */
export function esTelefonoValido(telefono: string): boolean {
  return /^\+[1-9]\d{7,14}$/u.test(telefono);
}

/** The digits-only form Meta accepts in message payloads. */
export function telefonoParaMeta(telefono: string): string {
  return normalizarTelefono(telefono).replace(/^\+/u, "");
}
