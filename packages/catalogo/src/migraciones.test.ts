import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { sembrarMaestros } from "./maestros.ts";
import { MatrizRepo } from "./matriz-repo.ts";
import { migrar } from "./migraciones/index.ts";
import { ejecutar } from "./prueba-base.ts";

describe("migrations and master data", () => {
  it("runs once: a second run applies nothing", async () => {
    const segunda = await ejecutar(migrar);

    expect(segunda).toEqual([]);
  });

  it("seeds the 2026 matrix and the 6 competencies, and seeding again duplicates nothing", async () => {
    const { arbol, competencias, subtemas, reglas } = await ejecutar(
      Effect.gen(function* () {
        yield* sembrarMaestros;
        const repo = yield* MatrizRepo;
        const sql = yield* SqlClient.SqlClient;
        const [conteo] = yield* sql<{ readonly subtemas: number; readonly reglas: number }>`
          SELECT (SELECT count(*)::int FROM catalogo.subtema) AS subtemas,
                 (SELECT count(*)::int FROM catalogo.regla_pin) AS reglas`;
        return {
          arbol: yield* repo.listarArbol,
          competencias: yield* repo.listarCompetencias,
          subtemas: conteo?.subtemas,
          reglas: conteo?.reglas,
        };
      }),
    );

    expect(arbol.map((eje) => eje.codigo)).toEqual(["TEC", "SOC", "EST"]);
    expect(arbol.flatMap((eje) => eje.temas).length).toBe(8);
    expect(arbol.find((eje) => eje.codigo === "EST")?.temas.map((tema) => tema.codigo)).toEqual([
      "EST-LID",
    ]);
    expect(competencias.length).toBe(6);
    expect(subtemas).toBe(21);
    expect(reglas).toBe(1);
  });

  it("orders each topic's subtopics by cycle", async () => {
    const arbol = await ejecutar(
      Effect.gen(function* () {
        const repo = yield* MatrizRepo;
        return yield* repo.listarArbol;
      }),
    );
    const protocolos = arbol.flatMap((eje) => eje.temas).find((tema) => tema.codigo === "TEC-PRO");

    expect(protocolos?.subtemas.map((subtema) => subtema.ciclo)).toEqual([1, 2, 3]);
  });
});
