import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { borrador, cursoAlterada, protocoloMayores, tarjetaAlterada } from "./datos-prueba.ts";
import { ejecutar, ejecutarExit } from "./prueba-base.ts";

const conTodo = <A, E, R>(programa: (repo: ContenidoRepo["Service"]) => Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const repo = yield* ContenidoRepo;
    yield* repo.insertar(tarjetaAlterada);
    yield* repo.insertar(protocoloMayores);
    yield* repo.insertar(cursoAlterada);
    yield* repo.insertar(borrador);
    return yield* programa(repo);
  });

const codigos = (lista: ReadonlyArray<{ readonly codigo: string }>) =>
  lista.map((item) => item.codigo);

describe("ContenidoRepo", () => {
  it("reads back exactly what it stored, including competencies", async () => {
    const leida = await ejecutar(conTodo((repo) => repo.obtener(tarjetaAlterada.id)));

    expect(leida).toEqual(tarjetaAlterada);
    expect(leida.tipo).toBe("tarjeta");
  });

  it("stores course lessons in their own table and reads them back in order", async () => {
    const leido = await ejecutar(conTodo((repo) => repo.obtener(cursoAlterada.id)));

    expect(leido).toEqual(cursoAlterada);
  });

  it("fails with ContenidoNoEncontrado for an unknown id", async () => {
    const salida = await ejecutarExit(
      conTodo((repo) => repo.obtener("99999999-9999-4999-8999-999999999999")),
    );

    expect(Exit.isFailure(salida) && String(salida.cause)).toMatch(/ContenidoNoEncontrado/u);
  });

  it("lists only published content", async () => {
    const lista = await ejecutar(conTodo((repo) => repo.listarPublicados({})));

    expect(codigos(lista)).toEqual(["P-1.9", "CUR-0001", "T-0001"]);
  });

  it("filters by kind, cycle, channel and competency", async () => {
    const { tarjetas, ciclo2, telefonico, orientacion } = await ejecutar(
      conTodo((repo) =>
        Effect.all({
          tarjetas: repo.listarPublicados({ tipo: "tarjeta" }),
          ciclo2: repo.listarPublicados({ ciclo: 2 }),
          telefonico: repo.listarPublicados({ canal: "telefonico" }),
          orientacion: repo.listarPublicados({ competencia: "orientacion_ciudadania" }),
        }),
      ),
    );

    expect(codigos(tarjetas)).toEqual(["T-0001"]);
    expect(codigos(ciclo2)).toEqual(["P-1.9"]);
    expect(codigos(telefonico)).toEqual(["CUR-0001", "T-0001"]);
    expect(codigos(orientacion)).toEqual(["P-1.9"]);
  });

  it("filters by axis, and by topic with or without related topics", async () => {
    const { tecnico, social, socialRelacionado, estrategico } = await ejecutar(
      conTodo((repo) =>
        Effect.all({
          tecnico: repo.listarPublicados({ eje: "TEC" }),
          social: repo.listarPublicados({ tema: "SOC-SER" }),
          socialRelacionado: repo.listarPublicados({ tema: "SOC-SER", incluirRelacionados: true }),
          estrategico: repo.listarPublicados({ eje: "EST" }),
        }),
      ),
    );

    expect(tecnico.length).toBe(3);
    expect(social).toEqual([]);
    expect(codigos(socialRelacionado)).toEqual(["CUR-0001", "T-0001"]);
    expect(estrategico).toEqual([]);
  });
});
