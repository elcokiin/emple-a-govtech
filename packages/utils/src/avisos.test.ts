import { describe, expect, it } from "vitest";
import {
  esPedidoDeBaja,
  esTelefonoValido,
  normalizarTelefono,
  telefonoParaMeta,
  textoDeAviso,
  textoDeBaja,
} from "./avisos.ts";

describe("textoDeAviso", () => {
  it("includes the link and how to stop the reminders", () => {
    const texto = textoDeAviso("https://entrenador.example/practica");

    expect(texto).toContain("https://entrenador.example/practica");
    expect(texto).toContain("SALIR");
  });

  it("carries no score or feedback words", () => {
    expect(textoDeAviso("https://entrenador.example/practica")).not.toMatch(
      /puntaje|resultado|mejora|fortaleza/iu,
    );
  });
});

describe("textoDeBaja", () => {
  it("confirms that reminders stop without asking for anything else", () => {
    expect(textoDeBaja()).toContain("No te enviaremos más avisos");
  });
});

describe("esPedidoDeBaja", () => {
  it.each(["SALIR", "salir.", "Baja", "STOP", "  cancelar ", "No más avisos, gracias"])(
    "treats %j as a request to stop",
    (respuesta) => {
      expect(esPedidoDeBaja(respuesta)).toBe(true);
    },
  );

  it.each(["Listo, ya practico", "¿Cómo salgo de la app?", "Gracias"])(
    "does not treat %j as a request to stop",
    (respuesta) => {
      expect(esPedidoDeBaja(respuesta)).toBe(false);
    },
  );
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
