const API_PREFIX = "/api";
const HELLO_PATH = "/hello";
const HEALTH_PATH = "/health";
const AVISOS_PATH = "/avisos";
const AVISOS_PREFERENCIA_PATH = "/avisos/preferencia";
const AVISOS_ESTADO_PATH = "/avisos/:telefono";
const KAPSO_WEBHOOK_PATH = "/webhooks/kapso";
const ASISTENTE_PATH = "/asistente";

/** Paths callers can use without re-typing route strings. */
export const apiRoutes = {
  hello: `${API_PREFIX}${HELLO_PATH}`,
  health: `${API_PREFIX}${HEALTH_PATH}`,
  avisos: `${API_PREFIX}${AVISOS_PATH}`,
  avisosPreferencia: `${API_PREFIX}${AVISOS_PREFERENCIA_PATH}`,
  avisosEstado: (telefono: string) => `${API_PREFIX}${AVISOS_PATH}/${encodeURIComponent(telefono)}`,
  kapsoWebhook: `${API_PREFIX}${KAPSO_WEBHOOK_PATH}`,
  asistente: `${API_PREFIX}${ASISTENTE_PATH}`,
} as const;

export { API_PREFIX, HEALTH_PATH, HELLO_PATH, AVISOS_PATH, AVISOS_PREFERENCIA_PATH };
export { ASISTENTE_PATH, AVISOS_ESTADO_PATH, KAPSO_WEBHOOK_PATH };
