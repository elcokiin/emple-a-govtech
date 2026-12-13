import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { type CampoSesion, datosDeLaSesion, nuevaSesionMachine } from "./nueva-sesion-machine.ts";

const iniciar = () => createActor(nuevaSesionMachine).start();
type Actor = ReturnType<typeof iniciar>;

const escribir = (actor: Actor, campos: ReadonlyArray<readonly [CampoSesion, string]>) => {
  for (const [campo, valor] of campos) {
    actor.send({ type: "texto", campo, valor });
  }
};

describe("nuevaSesionMachine", () => {
  it("does not advance without a modality or with an incomplete schedule", () => {
    const actor = iniciar();
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("modalidad");

    actor.send({ type: "modalidad", modalidad: "presencial" });
    actor.send({ type: "siguiente" });
    escribir(actor, [
      ["titulo", "Taller"],
      ["tema", "TEC-PRO"],
      ["fecha", "2026-12-20"],
      ["horaInicio", "11:00"],
      ["horaFin", "09:00"],
      ["cupo", "15"],
      ["lugar", "SuperCADE Suba"],
    ]);
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("agenda");
  });

  it("builds the contract payload with Bogotá time in UTC", () => {
    const actor = iniciar();
    actor.send({ type: "modalidad", modalidad: "presencial" });
    actor.send({ type: "siguiente" });
    escribir(actor, [
      ["titulo", " Taller "],
      ["tema", "TEC-PRO"],
      ["fecha", "2026-12-20"],
      ["horaInicio", "09:00"],
      ["horaFin", "11:00"],
      ["cupo", "15"],
      ["lugar", "SuperCADE Suba"],
    ]);
    actor.send({ type: "siguiente" });
    actor.send({ type: "contenido", id: "a" });
    actor.send({ type: "contenido", id: "b" });
    actor.send({ type: "contenido", id: "a" });

    expect(actor.getSnapshot().value).toBe("contenido");
    expect(datosDeLaSesion(actor.getSnapshot().context)).toEqual({
      titulo: "Taller",
      descripcion: "",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "presencial",
        inicio: "2026-12-20T14:00:00.000Z",
        fin: "2026-12-20T16:00:00.000Z",
        cupo: 15,
        lugar: "SuperCADE Suba",
      },
      contenidoIds: ["b"],
    });
  });

  it("takes a recommendation and goes on to when and where", () => {
    const actor = iniciar();
    actor.send({
      type: "aplicarPropuesta",
      modalidad: "virtual_asincronica",
      titulo: "Curso: personas mayores",
      descripcion: "Propuesta",
      tema: "TEC-PRO",
      contenidoIds: ["a", "b"],
    });

    expect(actor.getSnapshot().value).toBe("agenda");
    expect(actor.getSnapshot().context).toMatchObject({
      modalidad: "virtual_asincronica",
      tema: "TEC-PRO",
      contenidoIds: ["a", "b"],
    });
  });
});
