import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { ResultadoEncuesta } from "./encuesta.ts";

const resultado = {
  entidad: "Entidad de demostración",
  punto: "Punto de demostración",
  canal: "telefonico",
  periodo: "2026-11",
  respuestas: 120,
  tratoBajoPct: 10.4,
  resueltaPct: 80.7,
  claroQueSiguePct: null,
};

describe("ResultadoEncuesta", () => {
  it("keeps only aggregated numbers and drops answers and complaints", () => {
    const decodificado = Schema.decodeUnknownSync(ResultadoEncuesta)({
      ...resultado,
      respuestasAbiertas: ["El funcionario de la ventanilla 3 fue grosero"],
      ciudadanos: ["Nombre de demostración"],
    });

    expect(Object.keys(decodificado).toSorted()).toStrictEqual([
      "canal",
      "claroQueSiguePct",
      "entidad",
      "periodo",
      "punto",
      "respuestas",
      "resueltaPct",
      "tratoBajoPct",
    ]);
  });

  it("rejects a result with fewer than 10 answers", () => {
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, respuestas: 9 }),
    ).toThrow();
  });

  it("rejects percentages outside 0 to 100 and malformed months", () => {
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, tratoBajoPct: 101 }),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, periodo: "2026-13" }),
    ).toThrow();
  });

  it("rejects a channel the entities do not survey", () => {
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, canal: "whatsapp" }),
    ).toThrow();
  });

  it("accepts the suggested question when the entity asks it", () => {
    expect(
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, claroQueSiguePct: 71 })
        .claroQueSiguePct,
    ).toBe(71);
  });
});
