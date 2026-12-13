import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MAPA_SECRETOS, parsearArchivoEnv, parsearArgumentos } from "./secretos-azure.ts";

describe("secretos-azure", () => {
  it("parses KEY=VALUE lines, ignores comments and empty values, and strips quotes", () => {
    const parsed = parsearArchivoEnv(`
      # comment
      ANTHROPIC_API_KEY="sk-ant-demo"
      EMPTY_KEY=
      BETTER_AUTH_SECRET='super-secret-value'
      CATALOGO_DATABASE_URL=postgresql://user:pass@host:5432/postgres?sslmode=require
    `);

    expect(parsed.get("ANTHROPIC_API_KEY")).toBe("sk-ant-demo");
    expect(parsed.get("BETTER_AUTH_SECRET")).toBe("super-secret-value");
    expect(parsed.get("CATALOGO_DATABASE_URL")).toBe(
      "postgresql://user:pass@host:5432/postgres?sslmode=require",
    );
    expect(parsed.has("EMPTY_KEY")).toBe(false);
  });

  it("parses CLI subcommand, vault option, and forwarded command after --", () => {
    const opciones = parsearArgumentos(
      ["ejecutar", "--vault", "kv-cuid-dev-123", "--", "bun", "run", "dev"],
      {},
    );

    expect(opciones.subcomando).toBe("ejecutar");
    expect(opciones.vault).toBe("kv-cuid-dev-123");
    expect(opciones.soloJson).toBe(false);
    expect(opciones.comando).toEqual(["bun", "run", "dev"]);

    const listarJson = parsearArgumentos(["listar", "--vault", "kv-cuid-dev-123", "--json"], {});
    expect(listarJson.subcomando).toBe("listar");
    expect(listarJson.soloJson).toBe(true);
  });

  it("keeps every Key Vault secret name aligned with packages/infra/azure/api.bicep", () => {
    const apiBicep = readFileSync(resolve(import.meta.dirname, "../azure/api.bicep"), "utf8");
    for (const [nombreSecreto, variable] of Object.entries(MAPA_SECRETOS)) {
      expect(apiBicep).toContain(`'${nombreSecreto}': '${variable}'`);
    }
  });
});
