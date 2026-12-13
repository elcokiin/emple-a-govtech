import { describe, expect, it } from "vitest";
import { COMPORTAMIENTOS } from "./estados.ts";
import { Aviso, Clave, Modo } from "./resultado.ts";
import { MODOS_CON_TEXTO, textoDe, textoDeAviso, textoDeModo, textoFortaleza } from "./textos.ts";

const PROHIBIDOS: ReadonlyArray<RegExp> = [
  /Q\d\d/,
  /probabilidad/i,
  /%/,
  /\bpuntaje\b/i,
  /\bnota\b/i,
  /[a-z]+_[a-z]+/,
];

function todosLosTextos(): ReadonlyArray<string> {
  const textos: Array<string> = [];
  for (const clave of Clave.literals) {
    const texto = textoDe(clave);
    textos.push(texto.mejora, texto.otraForma);
  }
  for (const comportamiento of COMPORTAMIENTOS) {
    textos.push(textoFortaleza(comportamiento));
  }
  for (const modo of MODOS_CON_TEXTO) {
    textos.push(textoDeModo(modo));
  }
  for (const aviso of Aviso.literals) {
    textos.push(textoDeAviso(aviso));
  }
  return textos;
}

describe("textos", () => {
  it("every key has an improvement text and another way to say it", () => {
    for (const clave of Clave.literals) {
      const texto = textoDe(clave);
      expect(texto.mejora.length).toBeGreaterThan(0);
      expect(texto.otraForma.length).toBeGreaterThan(0);
    }
  });

  it("trato orienta en lugar de acusar", () => {
    expect(textoDe("trato").mejora).toBe(
      "Un tono cercano ayuda a que la persona se sienta atendida.",
    );
  });

  it("only behaviors have a strength text", () => {
    for (const clave of Clave.literals) {
      const esComportamiento = COMPORTAMIENTOS.some((c) => c === clave);
      expect(textoDe(clave).fortaleza !== undefined).toBe(esComportamiento);
    }
    for (const comportamiento of COMPORTAMIENTOS) {
      expect(textoFortaleza(comportamiento).length).toBeGreaterThan(0);
    }
  });

  it("every mode with a message and every notice has text; the rest are not offered", () => {
    for (const modo of MODOS_CON_TEXTO) {
      expect(textoDeModo(modo).length).toBeGreaterThan(0);
    }
    for (const aviso of Aviso.literals) {
      expect(textoDeAviso(aviso).length).toBeGreaterThan(0);
    }
    const sinTexto = Modo.literals.filter((m) => !MODOS_CON_TEXTO.some((c) => c === m));
    expect(sinTexto).toStrictEqual(["normal", "textoFijo"]);
  });

  it("no text leaks codes, probabilities, grades or alert names", () => {
    for (const texto of todosLosTextos()) {
      for (const prohibido of PROHIBIDOS) {
        expect(texto).not.toMatch(prohibido);
      }
    }
  });

  it("no text contains a camelCase identifier of Clave, Modo or Aviso", () => {
    // Plain Spanish words (trato, normal, reconoce, escucha) are skipped: only camelCase literals.
    const identificadores = [...Clave.literals, ...Modo.literals, ...Aviso.literals].filter((l) =>
      /[A-Z]/.test(l),
    );
    expect(identificadores.length).toBeGreaterThan(0);
    for (const texto of todosLosTextos()) {
      for (const identificador of identificadores) {
        expect(texto).not.toContain(identificador);
      }
    }
  });

  it("keeps accents and eñes intact", () => {
    expect(textoFortaleza("reconoce")).toBe("Reconociste lo que sentía.");
    expect(textoDeModo("practicaCorta")).toBe("Aún no hay suficiente para revisar.");
    expect(textoDeAviso("manipulacion")).toBe("Evaluamos solo la atención.");
    expect(todosLosTextos().some((t) => /[áéíóúñ]/.test(t))).toBe(true);
    expect(todosLosTextos().some((t) => t.includes("�"))).toBe(false);
  });
});
