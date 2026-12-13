import { textoDe } from "@govtech/juez";
import { describe, expect, it } from "vitest";
import { EJEMPLOS, ejemploDe } from "./ejemplos.ts";

describe("ejemplos de resultado", () => {
  it("cover the four modes the screen shows", () => {
    expect(EJEMPLOS.map((ejemplo) => ejemplo.resultado.modo)).toStrictEqual([
      "normal",
      "practicaCorta",
      "juezNoDisponible",
      "revisionDudosa",
    ]);
  });

  it("the normal one has a strength and two improvements", () => {
    const { resultado } = ejemploDe("normal");
    expect(resultado.fortaleza).toBe("reconoce");
    expect(resultado.mejoras.map((punto) => punto.clave)).toStrictEqual([
      "datoSinRespaldo",
      "escucha",
    ]);
  });

  it("the other modes carry no improvements", () => {
    for (const codigo of ["practicaCorta", "juezNoDisponible", "revisionDudosa"] as const) {
      expect(ejemploDe(codigo).resultado.mejoras).toHaveLength(0);
    }
  });

  it("every improvement has a phrase to say it another way", () => {
    for (const punto of ejemploDe("normal").resultado.mejoras) {
      expect(textoDe(punto.clave).otraForma.length).toBeGreaterThan(0);
    }
  });
});
