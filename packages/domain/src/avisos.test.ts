import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { AvisoPractica, PreferenciaAvisos } from "./avisos.ts";

describe("AvisoPractica", () => {
  it("drops results and conversation details when decoding", () => {
    const aviso = Schema.decodeUnknownSync(AvisoPractica)({
      tipo: "recordatorio_practica",
      enlace: "https://entrenador.example/practica",
      puntaje: 42,
      feedback: "No dijiste qué sigue",
    });

    expect(Object.keys(aviso).toSorted()).toStrictEqual(["enlace", "tipo"]);
  });

  it("rejects any other kind of message", () => {
    expect(() =>
      Schema.decodeUnknownSync(AvisoPractica)({
        tipo: "resultado_practica",
        enlace: "https://entrenador.example/practica",
      }),
    ).toThrow();
  });
});

describe("PreferenciaAvisos", () => {
  it("requires an explicit yes or no", () => {
    expect(() =>
      Schema.decodeUnknownSync(PreferenciaAvisos)({ actualizado: "2026-12-12T00:00:00.000Z" }),
    ).toThrow();
  });
});
