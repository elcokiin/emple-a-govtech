import { describe, expect, it } from "vitest";
import { MINIMO_RESPUESTAS, resumenEncuestas } from "./encuestas.ts";

const buena = { trato: 5, quedoClaroQueSigue: true, resolvio: "si" } as const;
const regular = { trato: 3, quedoClaroQueSigue: false, resolvio: "me_dijeron_a_donde_ir" } as const;
const mala = { trato: 1, quedoClaroQueSigue: false, resolvio: "no" } as const;

describe("resumenEncuestas", () => {
  it("shows no numbers below the minimum", () => {
    expect(resumenEncuestas([buena, buena, mala, regular])).toStrictEqual({
      disponible: false,
      faltan: 1,
    });
  });

  it("summarises once the minimum is reached", () => {
    expect(resumenEncuestas([buena, buena, buena, regular, mala])).toStrictEqual({
      disponible: true,
      respuestas: MINIMO_RESPUESTAS,
      tratoPromedio: 3.8,
      claroQueSiguePct: 60,
      resueltoPct: 80,
    });
  });

  it("counts being told where to go as resolved", () => {
    const resumen = resumenEncuestas([regular, regular, regular, regular, regular]);

    expect(resumen.disponible && resumen.resueltoPct).toBe(100);
  });
});
