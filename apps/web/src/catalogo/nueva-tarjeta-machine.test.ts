import { DatosContenido } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  datosDeLaTarjeta,
  faltaEnContenido,
  nuevaTarjetaMachine,
} from "./nueva-tarjeta-machine.ts";

const SUBTEMA_PRO_3 = "9f703a70-63e2-44c3-94b2-155ba1c7ce7e";

const completarClasificacion = (
  actor: ReturnType<typeof createActor<typeof nuevaTarjetaMachine>>,
) => {
  actor.send({ type: "tema", tema: "TEC-PRO" });
  actor.send({ type: "subtema", subtemaId: SUBTEMA_PRO_3, ciclo: 3 });
  actor.send({ type: "competencia", codigo: "empatia" });
};

const completarContenido = (actor: ReturnType<typeof createActor<typeof nuevaTarjetaMachine>>) => {
  actor.send({ type: "texto", campo: "codigo", valor: "T-0100" });
  actor.send({ type: "texto", campo: "titulo", valor: "Qué decir a una persona alterada" });
  actor.send({ type: "texto", campo: "descripcion", valor: "Frases que bajan la tensión" });
  actor.send({
    type: "texto",
    campo: "enunciado",
    valor: "Un ciudadano grita por la demora. ¿Qué dices?",
  });
  actor.send({ type: "opcion", indice: 0, valor: "Cálmese, por favor" });
  actor.send({ type: "opcion", indice: 1, valor: "Le estoy escuchando atentamente" });
  actor.send({ type: "correcta", indice: 1 });
  actor.send({
    type: "texto",
    campo: "explicacion",
    valor: "Validar lo que siente baja la tensión.",
  });
  actor.send({ type: "texto", campo: "fuenteRef", valor: "Manual V3, Cap. III §2.7, p. 59" });
};

describe("nuevaTarjetaMachine", () => {
  it("does not leave a step until it is complete", () => {
    const actor = createActor(nuevaTarjetaMachine).start();

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("clasificacion");

    completarClasificacion(actor);
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("contenido");

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("contenido");

    completarContenido(actor);
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("revision");
  });

  it("clears the subtopic when the topic changes and caps competencies at three", () => {
    const actor = createActor(nuevaTarjetaMachine).start();
    completarClasificacion(actor);
    for (const codigo of ["comunicacion_efectiva", "colaboracion", "efectividad"] as const) {
      actor.send({ type: "competencia", codigo });
    }
    actor.send({ type: "tema", tema: "SOC-SER" });

    expect(actor.getSnapshot().context.competencias).toEqual([
      "empatia",
      "comunicacion_efectiva",
      "colaboracion",
    ]);
    expect(actor.getSnapshot().context.subtemaId).toBe("");
  });

  it("explains what is missing in the content step", () => {
    const actor = createActor(nuevaTarjetaMachine).start();
    actor.send({ type: "texto", campo: "codigo", valor: "tarjeta 1" });

    expect(faltaEnContenido(actor.getSnapshot().context)).toContain(
      "El código debe tener la forma T-0100",
    );
  });

  it("builds a draft the API contract accepts, with the right answer by text", () => {
    const actor = createActor(nuevaTarjetaMachine).start();
    completarClasificacion(actor);
    completarContenido(actor);
    actor.send({ type: "agregarOpcion" });

    const datos = Schema.decodeUnknownSync(DatosContenido)(
      datosDeLaTarjeta(actor.getSnapshot().context),
    );

    expect(datos.cuerpo.tipo).toBe("tarjeta");
    expect(datos.cuerpo.tipo === "tarjeta" && datos.cuerpo.opciones.length).toBe(2);
    expect(
      datos.cuerpo.tipo === "tarjeta" &&
        datos.cuerpo.opciones.find(
          (opcion) => datos.cuerpo.tipo === "tarjeta" && datos.cuerpo.correctas.includes(opcion.id),
        )?.texto,
    ).toBe("Le estoy escuchando atentamente");
  });
});
