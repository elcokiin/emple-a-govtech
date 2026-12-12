import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { RespuestaEncuesta } from "./encuesta.ts";

const respuesta = {
  seudonimo: "p-7f3a",
  trato: 5,
  quedoClaroQueSigue: true,
  resolvio: "me_dijeron_a_donde_ir",
  respondida: "2026-12-12T15:05:00.000Z",
};

describe("RespuestaEncuesta", () => {
  it("keeps the three answers and drops anything about the citizen", () => {
    const decodificada = Schema.decodeUnknownSync(RespuestaEncuesta)({
      ...respuesta,
      nombre: "Nombre de demostración",
      documento: "52123456",
      comentario: "Me atendió muy bien",
    });

    expect(Object.keys(decodificada).toSorted()).toStrictEqual([
      "quedoClaroQueSigue",
      "resolvio",
      "respondida",
      "seudonimo",
      "trato",
    ]);
  });

  it("rejects a rating outside 1 to 5", () => {
    expect(() => Schema.decodeUnknownSync(RespuestaEncuesta)({ ...respuesta, trato: 6 })).toThrow();
    expect(() => Schema.decodeUnknownSync(RespuestaEncuesta)({ ...respuesta, trato: 0 })).toThrow();
  });

  it("rejects an answer without the servant's pseudonym", () => {
    expect(() =>
      Schema.decodeUnknownSync(RespuestaEncuesta)({ ...respuesta, seudonimo: "" }),
    ).toThrow();
  });
});
