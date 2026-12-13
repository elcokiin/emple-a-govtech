import { defineConfig } from "vitest/config";

/**
 * Each simulator test starts its own in-memory PGlite database for the catalog, which is CPU-heavy
 * while Vitest runs files in parallel. A longer timeout avoids failing on a busy machine; no test
 * waits on time.
 */
export default defineConfig({
  test: {
    testTimeout: 30_000,
  },
});
