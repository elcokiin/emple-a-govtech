import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { SegmentoTranscripcion } from "./transcripcion.ts";

describe("SegmentoTranscripcion", () => {
  it("decodes a final segment from the servant", () => {
    const segmento = Schema.decodeUnknownSync(SegmentoTranscripcion)({
      id: "s1",
      hablante: "servidor",
      estado: "final",
      texto: "Buenos días, doña Gloria",
      inicioMs: 0,
    });

    expect(segmento).toBeInstanceOf(SegmentoTranscripcion);
    expect(segmento.estado).toBe("final");
  });

  it("rejects an unknown speaker", () => {
    expect(() =>
      Schema.decodeUnknownSync(SegmentoTranscripcion)({
        id: "s1",
        hablante: "coordinador",
        estado: "final",
        texto: "Hola",
        inicioMs: 0,
      }),
    ).toThrow();
  });

  it("rejects a segment without an id", () => {
    expect(() =>
      Schema.decodeUnknownSync(SegmentoTranscripcion)({
        id: "",
        hablante: "ciudadano",
        estado: "parcial",
        texto: "Me rechazaron",
        inicioMs: 1200,
      }),
    ).toThrow();
  });
});
