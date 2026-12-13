import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { PROTOCOLOS, esTextoFijo, protocoloPorId } from "./protocolos.ts";

const TEXTO_FIJO = ["C16", "C18", "C21", "C23", "C24"];
const SIN_ERROR_DEL_MANUAL = ["C01", "C02", "C06", "C10", "C13", "C15", "C16", "C19", "C21"];

describe("PROTOCOLOS", () => {
  it("has exactly 25 protocols with unique ids", () => {
    expect(PROTOCOLOS).toHaveLength(25);
    expect(new Set(PROTOCOLOS.map((p) => p.id)).size).toBe(25);
  });

  it("marks only C16, C18, C21, C23 and C24 as fixed text", () => {
    const fijos = PROTOCOLOS.filter((p) => p.modo === "textoFijo").map((p) => p.id);
    expect(fijos).toStrictEqual(TEXTO_FIJO);
    expect(PROTOCOLOS.filter((p) => p.modo === "juez")).toHaveLength(20);
  });

  it("has no empty text fields or page", () => {
    for (const protocolo of PROTOCOLOS) {
      expect(protocolo.queSePide.trim()).not.toBe("");
      expect(protocolo.errorAEvitar.trim()).not.toBe("");
      expect(protocolo.pagina).toBeGreaterThan(0);
    }
  });

  it("has exactly 9 whose error is our interpretation", () => {
    const interpretados = PROTOCOLOS.filter((p) => !p.errorSalDelManual).map((p) => p.id);
    expect(interpretados).toStrictEqual(SIN_ERROR_DEL_MANUAL);
  });

  it("does not expose simulator data", () => {
    for (const protocolo of PROTOCOLOS) {
      expect(Object.keys(protocolo)).not.toContain("simulador");
      expect(Object.keys(protocolo)).not.toContain("seCalmaSi");
    }
  });
});

describe("protocoloPorId", () => {
  it("finds C10 with its page and interpreter", () => {
    const encontrado = protocoloPorId("C10");
    expect(Option.isSome(encontrado)).toBe(true);
    const protocolo = Option.getOrUndefined(encontrado);
    expect(protocolo?.pagina).toBe(24);
    expect(protocolo?.queSePide).toContain("intérprete");
  });

  it("flags C19 as our proposal and not C01", () => {
    expect(Option.getOrUndefined(protocoloPorId("C19"))?.casoPropuestoPorNosotros).toBe(true);
    expect(Option.getOrUndefined(protocoloPorId("C01"))?.casoPropuestoPorNosotros).toBe(false);
  });

  it("returns none for an unknown id", () => {
    expect(Option.isNone(protocoloPorId("C99"))).toBe(true);
  });
});

describe("esTextoFijo", () => {
  it("is true for fixed text protocols only", () => {
    expect(esTextoFijo("C16")).toBe(true);
    expect(esTextoFijo("C01")).toBe(false);
    expect(esTextoFijo("C99")).toBe(false);
  });
});
