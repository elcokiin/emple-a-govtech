import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { EventoAtencion } from "./atencion.ts";

describe("EventoAtencion", () => {
  it("keeps only the pseudonym and the two facts", () => {
    const evento = Schema.decodeUnknownSync(EventoAtencion)({
      seudonimo: "p-7f3a",
      ocurrio: "2026-12-12T15:00:00.000Z",
      cerroConSiguientePaso: true,
      duracionSegundos: 240,
      texto: "Buenos días, ¿en qué le ayudo?",
      servidor: "Nombre de demostración",
    });

    expect(Object.keys(evento).toSorted()).toStrictEqual([
      "cerroConSiguientePaso",
      "duracionSegundos",
      "ocurrio",
      "seudonimo",
    ]);
  });

  it("rejects an event without a pseudonym", () => {
    expect(() =>
      Schema.decodeUnknownSync(EventoAtencion)({
        seudonimo: "",
        ocurrio: "2026-12-12T15:00:00.000Z",
        cerroConSiguientePaso: false,
        duracionSegundos: 90,
      }),
    ).toThrow();
  });
});
