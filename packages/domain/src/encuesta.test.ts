import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { ResultadoEncuesta } from "./encuesta.ts";

const resultado = {
  entidad: "Entidad de demostración",
  periodo: "2026-11",
  respuestas: 120,
  satisfechosPct: 86,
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
      "claroQueSiguePct",
      "entidad",
      "periodo",
      "respuestas",
      "satisfechosPct",
    ]);
  });

  it("rejects a result with fewer than 5 answers", () => {
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, respuestas: 4 }),
    ).toThrow();
  });

  it("rejects percentages outside 0 to 100 and malformed months", () => {
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, satisfechosPct: 101 }),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, periodo: "2026-13" }),
    ).toThrow();
  });

  it("accepts the suggested question when the entity asks it", () => {
    expect(
      Schema.decodeUnknownSync(ResultadoEncuesta)({ ...resultado, claroQueSiguePct: 71 })
        .claroQueSiguePct,
    ).toBe(71);
  });
});
