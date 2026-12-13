import { describe, expect, it } from "vitest";
import { fusionarSegmento, pausarTurno, textoDelTurno } from "./segmentos.ts";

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

const servidor = (id: string, texto: string, estado: "parcial" | "final" = "final") => ({
  id,
  hablante: "servidor" as const,
  estado,
  texto,
});
const ciudadano = (id: string, texto: string) => ({
  id,
  hablante: "ciudadano" as const,
  estado: "final" as const,
  texto,
});

describe("pausarTurno", () => {
  it("keeps what the servant was saying when the microphone is muted", () => {
    const antes = [
      ciudadano("c1", "¿Qué hago ahora?"),
      servidor("s1", "Buenos días, le cuento que", "parcial"),
    ];

    expect(pausarTurno(antes)).toStrictEqual([
      ciudadano("c1", "¿Qué hago ahora?"),
      servidor("s1", "Buenos días, le cuento que"),
    ]);
  });

  it("drops an empty partial and leaves the citizen's lines alone", () => {
    const antes = [ciudadano("c1", "Hola"), servidor("s1", "  ", "parcial")];

    expect(pausarTurno(antes)).toStrictEqual([ciudadano("c1", "Hola")]);
  });
});

describe("textoDelTurno", () => {
  it("joins what was said before muting and after unmuting into one turn", () => {
    const segmentos = pausarTurno([
      ciudadano("c1", "Es la segunda vez que me cambian la cita."),
      servidor("s1", "Buenos días, le cuento que", "parcial"),
    ]);
    const despues = [...segmentos, servidor("s2", "el recibo   llega el lunes.")];

    expect(textoDelTurno(despues)).toBe("Buenos días, le cuento que el recibo llega el lunes.");
  });

  it("only takes what the servant said after the citizen's last line", () => {
    const segmentos = [
      servidor("s1", "Buenos días."),
      ciudadano("c1", "¿Y el recibo?"),
      servidor("s2", "Le llega el lunes."),
    ];

    expect(textoDelTurno(segmentos)).toBe("Le llega el lunes.");
  });

  it("is empty when the servant has not spoken yet", () => {
    expect(textoDelTurno([ciudadano("c1", "Hola")])).toBe("");
  });
});
