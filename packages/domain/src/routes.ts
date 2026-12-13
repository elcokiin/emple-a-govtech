const API_PREFIX = "/api";
const HELLO_PATH = "/hello";
const HEALTH_PATH = "/health";
const AVISOS_PATH = "/avisos";
const AVISOS_PREFERENCIA_PATH = "/avisos/preferencia";
const AVISOS_ESTADO_PATH = "/avisos/:telefono";
const KAPSO_WEBHOOK_PATH = "/webhooks/kapso";
const ASISTENTE_PATH = "/asistente";
const CATALOGO_PREFIX = "/api/catalogo";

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

/** Catalog paths (scope §5.1). Detail paths take the id or code at the end. */
export const catalogoRoutes = {
  ejes: `${CATALOGO_PREFIX}/ejes`,
  competencias: `${CATALOGO_PREFIX}/competencias`,
  contenidos: `${CATALOGO_PREFIX}/contenidos`,
  protocolos: `${CATALOGO_PREFIX}/protocolos`,
  casos: `${CATALOGO_PREFIX}/casos`,
  progreso: `${CATALOGO_PREFIX}/progreso`,
  cursos: `${CATALOGO_PREFIX}/cursos`,
  reglaPin: `${CATALOGO_PREFIX}/config/regla-pin`,
  lenguajeClaro: `${CATALOGO_PREFIX}/lenguaje-claro/verificar`,
  consolaContenidos: `${CATALOGO_PREFIX}/consola/contenidos`,
  consolaArchivos: `${CATALOGO_PREFIX}/consola/archivos`,
  consolaPermisos: `${CATALOGO_PREFIX}/consola/permisos`,
  consolaVencimientos: `${CATALOGO_PREFIX}/consola/vencimientos`,
  consolaImportar: `${CATALOGO_PREFIX}/consola/importar`,
  sesiones: `${CATALOGO_PREFIX}/sesiones`,
  consolaSesiones: `${CATALOGO_PREFIX}/consola/sesiones`,
  miRuta: `${CATALOGO_PREFIX}/mi-ruta`,
  miRutaParadas: `${CATALOGO_PREFIX}/mi-ruta/paradas`,
  cuentame: `${CATALOGO_PREFIX}/mi-ruta/cuentame`,
  consolaCuentame: `${CATALOGO_PREFIX}/consola/cuentame`,
} as const;

export {
  API_PREFIX,
  CATALOGO_PREFIX,
  HEALTH_PATH,
  HELLO_PATH,
  AVISOS_PATH,
  AVISOS_PREFERENCIA_PATH,
};
export { ASISTENTE_PATH, AVISOS_ESTADO_PATH, KAPSO_WEBHOOK_PATH };
