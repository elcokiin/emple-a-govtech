import { DatosContenido } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { armarCursoMachine, datosDelCurso, faltaEnCurso } from "./armar-curso-machine.ts";

const leccion = (numero: number) => ({
  contenidoId: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`,
  titulo: `Lección ${numero}`,
});

describe("armarCursoMachine", () => {
  it("orders lessons, ignores duplicates and stops at 12", () => {
    const actor = createActor(armarCursoMachine).start();
    for (const numero of [1, 2, 3]) {
      actor.send({ type: "agregar", leccion: leccion(numero) });
    }
    actor.send({ type: "agregar", leccion: leccion(2) });
    actor.send({ type: "mover", indice: 2, hacia: -1 });
    actor.send({ type: "mover", indice: 0, hacia: -1 });
    actor.send({ type: "quitar", indice: 0 });
    expect(actor.getSnapshot().context.lecciones.map((item) => item.titulo)).toEqual([
      "Lección 3",
      "Lección 2",
    ]);

    for (let numero = 10; numero < 30; numero += 1) {
      actor.send({ type: "agregar", leccion: leccion(numero) });
    }
    expect(actor.getSnapshot().context.lecciones.length).toBe(12);
  });

  it("walks through the three guarded steps and allows jumping back", () => {
    const actor = createActor(armarCursoMachine).start();
    expect(actor.getSnapshot().value).toBe("clasificacion");

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("clasificacion");

    actor.send({ type: "tema", tema: "TEC-PRO" });
    actor.send({ type: "subtema", subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e", ciclo: 3 });
    actor.send({ type: "competencia", codigo: "resolucion_conflictos" });
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("detalles");

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("detalles");

    for (const [campo, valor] of [
      ["codigo", "CUR-0100"],
      ["titulo", "Atender a una persona alterada"],
      ["descripcion", "Microcurso de demostración"],
      ["objetivo", "Bajar la tensión con frases de contención"],
      ["fuenteRef", "Manual V3, Cap. III §2.7"],
      ["duracionMin", "30"],
    ] as const) {
      actor.send({ type: "texto", campo, valor });
    }
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("lecciones");

    actor.send({ type: "irA", paso: "clasificacion" });
    expect(actor.getSnapshot().value).toBe("clasificacion");
  });

  it("builds a course the API contract accepts, with lessons numbered in order", () => {
    const actor = createActor(armarCursoMachine).start();
    actor.send({ type: "tema", tema: "TEC-PRO" });
    actor.send({ type: "subtema", subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e", ciclo: 3 });
    actor.send({ type: "competencia", codigo: "resolucion_conflictos" });
    for (const [campo, valor] of [
      ["codigo", "CUR-0100"],
      ["titulo", "Atender a una persona alterada"],
      ["descripcion", "Microcurso de demostración"],
      ["objetivo", "Bajar la tensión con frases de contención"],
      ["fuenteRef", "Manual V3, Cap. III §2.7"],
      ["duracionMin", "121"],
    ] as const) {
      actor.send({ type: "texto", campo, valor });
    }
    actor.send({ type: "agregar", leccion: leccion(1) });
    actor.send({ type: "agregar", leccion: leccion(2) });

    expect(faltaEnCurso(actor.getSnapshot().context)).toEqual([
      "La duración va de 1 a 120 minutos",
    ]);

    actor.send({ type: "texto", campo: "duracionMin", valor: "30" });
    const datos = Schema.decodeUnknownSync(DatosContenido)(
      datosDelCurso(actor.getSnapshot().context),
    );

    expect(
      datos.cuerpo.tipo === "curso" && datos.cuerpo.lecciones.map((item) => item.orden),
    ).toEqual([1, 2]);
  });
});
