import { describe, expect, it } from "vitest";
import { esTelefonoValido, normalizarTelefono, telefonoParaMeta, textoDeAviso } from "./avisos.ts";

describe("textoDeAviso", () => {
  it("includes the practice link", () => {
    const texto = textoDeAviso("https://entrenador.example/practica");

    expect(texto).toContain("https://entrenador.example/practica");
  });

  it("carries no score or feedback words", () => {
    expect(textoDeAviso("https://entrenador.example/practica")).not.toMatch(
      /puntaje|resultado|mejora|fortaleza/iu,
    );
  });
});

describe("normalizarTelefono", () => {
  it.each([
    ["+57 300 123 4567", "+573001234567"],
    ["(+57) 300.123.4567", "+573001234567"],
    ["0057 300 123 4567", "+573001234567"],
    ["  +12023011157  ", "+12023011157"],
  ])("turns %j into %j", (entrada, esperado) => {
    expect(normalizarTelefono(entrada)).toBe(esperado);
  });

  it("accepts E.164 numbers and rejects ambiguous ones", () => {
    expect(esTelefonoValido("+573001234567")).toBe(true);
    expect(esTelefonoValido("3001234567")).toBe(false);
    expect(esTelefonoValido("+0123")).toBe(false);
  });

  it("gives Meta the digits without the plus", () => {
    expect(telefonoParaMeta("+57 300 123 4567")).toBe("573001234567");
  });
});
