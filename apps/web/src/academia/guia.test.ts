import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIA, indiceGuia } from "./guia.ts";

const publico = new URL("../../public/academia/", import.meta.url);

describe("recorrido guiado de la Academia", () => {
  it("cada paso tiene su pantalla y su voz grabada", () => {
    for (const paso of GUIA) {
      expect(existsSync(new URL(`${paso.id}.webp`, publico)), paso.id).toBe(true);
      expect(existsSync(new URL(`voz/${paso.id}.mp3`, publico)), paso.id).toBe(true);
    }
  });

  it("el foco cae dentro de la pantalla", () => {
    for (const { foco, id } of GUIA) {
      expect(foco.x >= 0 && foco.y >= 0, id).toBe(true);
      expect(foco.x + foco.w <= 100 && foco.y + foco.h <= 100, id).toBe(true);
    }
  });

  it("lee el paso de la URL y vuelve al primero si no es válido", () => {
    expect(indiceGuia("3")).toBe(2);
    expect(indiceGuia("")).toBe(0);
    expect(indiceGuia("99")).toBe(0);
  });

  it("termina con los indicadores del reto", () => {
    expect(GUIA.at(-1)?.texto).toMatch(/uso activo.*recurrentes.*satisfacción.*recordación/);
  });
});
