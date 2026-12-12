import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { AutorizacionTratamiento, IniciarTranscripcion } from "./autorizacion.ts";

const autorizacion = {
  id: "a-1",
  aceptada: true,
  versionAviso: "aviso-2026-12",
  medio: "pantalla",
  otorgada: "2026-12-12T15:00:00.000Z",
};

describe("IniciarTranscripcion", () => {
  it("opens the microphone only with an accepted authorization", () => {
    const pedido = Schema.decodeUnknownSync(IniciarTranscripcion)({ autorizacion });

    expect(pedido.autorizacion).toBeInstanceOf(AutorizacionTratamiento);
  });

  it("is blocked without an authorization", () => {
    expect(() => Schema.decodeUnknownSync(IniciarTranscripcion)({})).toThrow();
  });

  it("is blocked when the citizen did not accept", () => {
    expect(() =>
      Schema.decodeUnknownSync(IniciarTranscripcion)({
        autorizacion: { ...autorizacion, aceptada: false },
      }),
    ).toThrow();
  });

  it("is blocked without the version of the privacy notice", () => {
    expect(() =>
      Schema.decodeUnknownSync(IniciarTranscripcion)({
        autorizacion: { ...autorizacion, versionAviso: "" },
      }),
    ).toThrow();
  });
});

describe("AutorizacionTratamiento", () => {
  it("keeps no data about the citizen", () => {
    const registro = Schema.decodeUnknownSync(AutorizacionTratamiento)({
      ...autorizacion,
      nombre: "Nombre de demostración",
      documento: "52123456",
    });

    expect(Object.keys(registro).toSorted()).toStrictEqual([
      "aceptada",
      "id",
      "medio",
      "otorgada",
      "versionAviso",
    ]);
  });

  it("accepts the signed paper form", () => {
    expect(
      Schema.decodeUnknownSync(AutorizacionTratamiento)({
        ...autorizacion,
        medio: "formato_fisico",
      }).medio,
    ).toBe("formato_fisico");
  });
});
