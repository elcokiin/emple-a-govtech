import { describe, expect, it } from "vitest";
import { esPedidoDeBaja, textoDeAviso } from "./avisos.ts";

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
