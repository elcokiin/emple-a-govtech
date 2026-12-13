import { defineConfig } from "vitest/config";

/**
 * Each catalog test starts its own in-memory PGlite database, which is CPU-heavy while Vitest runs
 * files in parallel. A longer timeout avoids failing tests on a busy machine; no test waits on time.
 */
export default defineConfig({
  test: {
    testTimeout: 30_000,
  },
});
