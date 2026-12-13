const API_PREFIX = "/api";
const AUTH_PREFIX = "/api/auth";
const HELLO_PATH = "/hello";
const HEALTH_PATH = "/health";
const AVISOS_PATH = "/avisos";
const AVISOS_PREFERENCIA_PATH = "/avisos/preferencia";
const AVISOS_ESTADO_PATH = "/avisos/:telefono";
const KAPSO_WEBHOOK_PATH = "/webhooks/kapso";
const ASISTENTE_PATH = "/asistente";
const RESULTADO_PATH = "/resultado";
const COPILOTO_PATH = "/copiloto";
const COPILOTO_CIERRE_PATH = "/copiloto/cierre";
const COPILOTO_CHAT_PATH = "/copiloto/chat";
const ASISTENTE_FUENTES_PATH = "/asistente/fuentes";
const CATALOGO_PREFIX = "/api/catalogo";
const SIMULADOR_PREFIX = "/api/simulador";

/** Paths callers can use without re-typing route strings. */
export const apiRoutes = {
  hello: `${API_PREFIX}${HELLO_PATH}`,
  health: `${API_PREFIX}${HEALTH_PATH}`,
  avisos: `${API_PREFIX}${AVISOS_PATH}`,
  avisosPreferencia: `${API_PREFIX}${AVISOS_PREFERENCIA_PATH}`,
  avisosEstado: (telefono: string) => `${API_PREFIX}${AVISOS_PATH}/${encodeURIComponent(telefono)}`,
  kapsoWebhook: `${API_PREFIX}${KAPSO_WEBHOOK_PATH}`,
  asistente: `${API_PREFIX}${ASISTENTE_PATH}`,
  resultado: `${API_PREFIX}${RESULTADO_PATH}`,
  copiloto: `${API_PREFIX}${COPILOTO_PATH}`,
  copilotoCierre: `${API_PREFIX}${COPILOTO_CIERRE_PATH}`,
  copilotoChat: `${API_PREFIX}${COPILOTO_CHAT_PATH}`,
  asistenteFuentes: `${API_PREFIX}${ASISTENTE_FUENTES_PATH}`,
} as const;

/** Better Auth base path mounted on the API server. */
export const authRoutes = {
  base: AUTH_PREFIX,
  getSession: `${AUTH_PREFIX}/get-session`,
  signInEmail: `${AUTH_PREFIX}/sign-in/email`,
  signUpEmail: `${AUTH_PREFIX}/sign-up/email`,
  signOut: `${AUTH_PREFIX}/sign-out`,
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
  miRutaCatarsis: `${CATALOGO_PREFIX}/mi-ruta/catarsis`,
  miRutaCatarsisEntradas: `${CATALOGO_PREFIX}/mi-ruta/catarsis/entradas`,
  miRutaTelefono: `${CATALOGO_PREFIX}/mi-ruta/telefono`,
  consolaCatarsis: `${CATALOGO_PREFIX}/consola/catarsis`,
  consolaSentimientos: `${CATALOGO_PREFIX}/consola/sentimientos`,
  consolaTelefonos: `${CATALOGO_PREFIX}/consola/telefonos`,
  lider: `${CATALOGO_PREFIX}/lider`,
  adaptaciones: `${CATALOGO_PREFIX}/adaptaciones`,
  consolaContenidosLideres: `${CATALOGO_PREFIX}/consola/contenidos-lideres`,
  consolaEntidades: `${CATALOGO_PREFIX}/consola/entidades`,
} as const;

/** Simulator paths: cases, practice attempts and voice. Detail paths take the id at the end. */
export const simuladorRoutes = {
  casos: `${SIMULADOR_PREFIX}/casos`,
  practicas: `${SIMULADOR_PREFIX}/practicas`,
  iniciar: `${SIMULADOR_PREFIX}/practicas/iniciar`,
  vozSesion: `${SIMULADOR_PREFIX}/voz/sesion`,
  vozTranscribir: `${SIMULADOR_PREFIX}/voz/transcribir`,
  vozAudio: `${SIMULADOR_PREFIX}/voz/audio`,
} as const;

export { API_PREFIX, AUTH_PREFIX, CATALOGO_PREFIX, HEALTH_PATH, HELLO_PATH, SIMULADOR_PREFIX };
export {
  AVISOS_PREFERENCIA_PATH,
  AVISOS_PATH,
  ASISTENTE_FUENTES_PATH,
  ASISTENTE_PATH,
  AVISOS_ESTADO_PATH,
  COPILOTO_CHAT_PATH,
  COPILOTO_CIERRE_PATH,
  COPILOTO_PATH,
  KAPSO_WEBHOOK_PATH,
  RESULTADO_PATH,
};
