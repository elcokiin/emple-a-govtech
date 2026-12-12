import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: [
    "node_modules",
    "dist",
    ".alchemy",
    "tools/oxlint/anti-slop",
    ".agents",
    ".claude",
    ".codex",
    ".opencode",
  ],
});
