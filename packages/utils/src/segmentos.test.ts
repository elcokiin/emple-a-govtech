import { describe, expect, it } from "vitest";
import { fusionarSegmento } from "./segmentos.ts";

describe("fusionarSegmento", () => {
  it("replaces a partial segment with the next one that has the same id", () => {
    const parcial = { id: "s1", texto: "Buenos" };
    const final = { id: "s1", texto: "Buenos días" };

    expect(fusionarSegmento([parcial], final)).toStrictEqual([final]);
  });

  it("appends a segment with a new id at the end", () => {
    const primero = { id: "s1", texto: "Buenos días" };
    const segundo = { id: "s2", texto: "¿En qué le ayudo?" };

    expect(fusionarSegmento([primero], segundo)).toStrictEqual([primero, segundo]);
  });

  it("keeps the order when a middle segment changes", () => {
    const lista = [
      { id: "s1", texto: "a" },
      { id: "s2", texto: "b" },
      { id: "s3", texto: "c" },
    ];

    expect(fusionarSegmento(lista, { id: "s2", texto: "B" }).map((s) => s.texto)).toStrictEqual([
      "a",
      "B",
      "c",
    ]);
  });
});
