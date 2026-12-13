import { describe, expect, it } from "vitest";
import {
  legibilidadFernandezHuerta,
  silabas,
  sinErroresDeLenguaje,
  verificarLenguajeClaro,
} from "./lenguaje-claro.ts";

const reglas = (texto: string, tipo?: "general" | "enunciado") =>
  verificarLenguajeClaro(tipo === undefined ? { texto } : { texto, tipo }).map(
    (hallazgo) => hallazgo.regla,
  );

describe("silabas", () => {
  it("counts Spanish syllables, including hiatus and diphthongs", () => {
    expect(silabas("casa")).toBe(2);
    expect(silabas("ciudadanía")).toBe(5);
    expect(silabas("atención")).toBe(3);
    expect(silabas("poeta")).toBe(3);
    expect(silabas("cuidador")).toBe(3);
    expect(silabas("país")).toBe(2);
  });
});

describe("legibilidadFernandezHuerta", () => {
  it("rates short words and sentences higher than long ones", () => {
    const facil = "Le ayudo con su trámite. Traiga su cédula. Lo atendemos hoy.";
    const dificil =
      "La administración distrital, considerando las particularidades institucionales correspondientes, determinará procedimientos administrativos extraordinariamente complejos.";

    expect(legibilidadFernandezHuerta(facil)).toBeGreaterThan(80);
    expect(legibilidadFernandezHuerta(dificil)).toBeLessThan(60);
  });
});

describe("verificarLenguajeClaro", () => {
  it("accepts a plain sentence from the Manual without findings", () => {
    expect(reglas("Le estoy escuchando atentamente.")).toEqual([]);
  });

  it("flags non-inclusive terms as errors, with the term the Manual recommends", () => {
    const [hallazgo] = verificarLenguajeClaro({ texto: "Atienda al indigente con respeto." });

    expect(hallazgo?.severidad).toBe("error");
    expect(hallazgo?.sugerencia).toBe("persona habitante de calle");
    expect(sinErroresDeLenguaje("Atienda a la persona de la tercera edad.")).toBe(false);
    expect(sinErroresDeLenguaje("Atienda a la persona mayor.")).toBe(true);
  });

  it("matches whole words only, with or without capitals", () => {
    expect(reglas("Inválido")).toEqual(["no_incluyente"]);
    expect(reglas("El documento quedó invalidado.")).toEqual([]);
  });

  it("flags legal jargon and nominalizations as warnings with a suggestion", () => {
    const hallazgos = verificarLenguajeClaro({
      texto: "En virtud de la norma, debe realizar la verificación del documento.",
    });

    expect(hallazgos.map((hallazgo) => [hallazgo.regla, hallazgo.severidad])).toEqual([
      ["jerga", "advertencia"],
      ["sustantivacion", "advertencia"],
    ]);
    expect(hallazgos[0]?.sugerencia).toBe("por");
  });

  it("flags sentences of more than 25 words", () => {
    const larga = Array.from({ length: 26 }, () => "palabra").join(" ");

    expect(reglas(`${larga}.`)).toContain("oracion_larga");
    expect(reglas(Array.from({ length: 25 }, () => "palabra").join(" "))).not.toContain(
      "oracion_larga",
    );
  });

  it("checks the 280-character limit only for card statements", () => {
    const texto = `${"Respire. ".repeat(32)}`.trim();

    expect(reglas(texto, "enunciado")).toContain("enunciado_largo");
    expect(reglas(texto)).not.toContain("enunciado_largo");
  });

  it("reports low readability only for texts long enough to measure", () => {
    const dificil =
      "La administración distrital, considerando las particularidades institucionales correspondientes, determinará procedimientos administrativos extraordinariamente complejos para garantizar la implementación interinstitucional de las recomendaciones metodológicas establecidas previamente.";

    expect(reglas(dificil)).toContain("legibilidad");
    expect(reglas("Implementación interinstitucional.")).not.toContain("legibilidad");
  });
});
