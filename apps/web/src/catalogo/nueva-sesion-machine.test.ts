import { BorradorAdaptacion } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  type CampoSesion,
  adaptacionesDeLaSesion,
  datosDeLaSesion,
  nuevaSesionMachine,
} from "./nueva-sesion-machine.ts";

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

  it("tracks, edits and cleans up personalized material drafts as content is toggled", () => {
    const actor = iniciar();
    const docId = "d0c00000-0000-4000-8000-000000000001";
    actor.send({ type: "contenido", id: docId });

    const borrador = Schema.decodeUnknownSync(BorradorAdaptacion)({
      contenidoId: docId,
      formatoExportacion: "pdf",
      tituloAdaptado: "Guía — Secretaría General",
      resumenContextual: "Resumen inicial",
      ejemplosEntidad: [{ situacion: "Fila en SuperCADE", aplicacion: "Explicar paso a paso" }],
      notasPracticas: ["Hablar en lenguaje claro"],
      diapositivas: [{ titulo: "Contexto", puntos: ["Respeto"] }],
      fuenteOficial: "Manual V3",
      origen: "reglas",
      extractoOriginalUsado: true,
      proveedorIa: null,
    });
    actor.send({ type: "elegirProveedor", proveedor: "claude" });
    expect(actor.getSnapshot().context.proveedorPersonalizacion).toBe("claude");
    actor.send({ type: "guardarBorrador", borrador });
    actor.send({
      type: "editarBorrador",
      contenidoId: docId,
      campo: "tituloAdaptado",
      valor: "Guía editada por líder",
    });
    actor.send({ type: "elegirFormato", contenidoId: docId, formato: "pptx" });

    expect(adaptacionesDeLaSesion(actor.getSnapshot().context)).toEqual([
      expect.objectContaining({
        contenidoId: docId,
        formatoExportacion: "pptx",
        tituloAdaptado: "Guía editada por líder",
      }),
    ]);

    // Unchecking the material drops its adaptation automatically
    actor.send({ type: "contenido", id: docId });
    expect(adaptacionesDeLaSesion(actor.getSnapshot().context)).toEqual([]);
  });
});
