import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { copiarMcpMachine } from "./copiar-mcp-machine.ts";

describe("copiarMcpMachine", () => {
  it("copia el enlace MCP, entra en estado copiado y vuelve a inactivo al terminar la demora", async () => {
    const copiados: Array<string> = [];
    const actor = createActor(copiarMcpMachine, {
      input: {
        enlace: "https://wonderful-sea-093e14910.4.azurestaticapps.net/api/mcp",
        duracionMs: 25,
        copiar: async (texto) => {
          copiados.push(texto);
        },
      },
    });
    actor.start();

    expect(actor.getSnapshot().matches("inactivo")).toBe(true);

    actor.send({ type: "copiar" });
    await new Promise((resolve) => setTimeout(resolve, 5));

    expect(copiados).toEqual(["https://wonderful-sea-093e14910.4.azurestaticapps.net/api/mcp"]);
    expect(actor.getSnapshot().matches("copiado")).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(actor.getSnapshot().matches("inactivo")).toBe(true);
    actor.stop();
  });

  it("mantiene el estado copiado y reinicia el temporizador si se vuelve a hacer clic", async () => {
    const copiados: Array<string> = [];
    const actor = createActor(copiarMcpMachine, {
      input: {
        enlace: "https://wonderful-sea-093e14910.4.azurestaticapps.net/api/mcp",
        duracionMs: 40,
        copiar: async (texto) => {
          copiados.push(texto);
        },
      },
    });
    actor.start();

    actor.send({ type: "copiar" });
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(actor.getSnapshot().matches("copiado")).toBe(true);

    actor.send({ type: "copiar" });
    expect(actor.getSnapshot().matches("copiado")).toBe(true);
    expect(copiados).toHaveLength(2);

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(actor.getSnapshot().matches("copiado")).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(actor.getSnapshot().matches("inactivo")).toBe(true);
    actor.stop();
  });

  it("vuelve a inactivo si falla el acceso al portapapeles", async () => {
    const actor = createActor(copiarMcpMachine, {
      input: {
        enlace: "https://wonderful-sea-093e14910.4.azurestaticapps.net/api/mcp",
        duracionMs: 25,
        copiar: async () => {
          throw new Error("Permiso denegado");
        },
      },
    });
    actor.start();

    actor.send({ type: "copiar" });
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(actor.getSnapshot().matches("inactivo")).toBe(true);
    actor.stop();
  });
});
