import { describe, expect, it } from "vitest";
import { RECORRIDO, etapaDe, puedeAbrir } from "./recorrido.ts";

const pasos = RECORRIDO.flatMap((etapa) => etapa.pasos);

describe("recorrido de la Academia", () => {
  it("cubre los cuatro roles en orden", () => {
    expect(RECORRIDO.map((etapa) => etapa.id)).toEqual([
      "servidor",
      "lider",
      "entrenador",
      "admin",
    ]);
  });

  it("cada rol encuentra su propia etapa", () => {
    for (const rol of ["servidor", "lider", "entrenador", "admin"] as const) {
      expect(RECORRIDO.some((etapa) => etapa.id === etapaDe(rol))).toBe(true);
    }
  });

  it("el servidor abre su ruta y el simulador, pero no la gestión del catálogo", () => {
    const paso = (vista: string) => {
      const encontrado = pasos.find((p) => p.vista === vista);
      if (encontrado === undefined) throw new Error(`Falta el paso ${vista}`);
      return encontrado;
    };
    expect(puedeAbrir(paso("ruta"), "servidor")).toBe(true);
    expect(puedeAbrir(paso("practicar"), "servidor")).toBe(true);
    expect(puedeAbrir(paso("revision"), "servidor")).toBe(false);
    expect(puedeAbrir(paso("admin"), "entrenador")).toBe(false);
  });

  it("cada paso tiene título, explicación corta y al menos un rol", () => {
    for (const paso of pasos) {
      expect(paso.titulo.length).toBeGreaterThan(0);
      expect(paso.que.length).toBeLessThanOrEqual(90);
      expect(paso.roles.length).toBeGreaterThan(0);
    }
  });
});
