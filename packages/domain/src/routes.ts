const API_PREFIX = "/api";
const HELLO_PATH = "/hello";
const HEALTH_PATH = "/health";
const CATALOGO_PREFIX = "/api/catalogo";

/** Paths callers can use without re-typing route strings. */
export const apiRoutes = {
  hello: `${API_PREFIX}${HELLO_PATH}`,
  health: `${API_PREFIX}${HEALTH_PATH}`,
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
} as const;

export { API_PREFIX, CATALOGO_PREFIX, HEALTH_PATH, HELLO_PATH };
