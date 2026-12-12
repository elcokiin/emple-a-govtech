const API_PREFIX = "/api";
const HELLO_PATH = "/hello";
const HEALTH_PATH = "/health";

/** Paths callers can use without re-typing route strings. */
export const apiRoutes = {
  hello: `${API_PREFIX}${HELLO_PATH}`,
  health: `${API_PREFIX}${HEALTH_PATH}`,
} as const;

export { API_PREFIX, HEALTH_PATH, HELLO_PATH };
