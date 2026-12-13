import { DatosContenido, NuevoPermiso } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  datosDelMaterial,
  faltaEnMaterial,
  nuevoMaterialMachine,
  permisoDelMaterial,
} from "./nuevo-material-machine.ts";

type Actor = ReturnType<typeof createActor<typeof nuevoMaterialMachine>>;

const completarDatos = (actor: Actor, tipo: "video" | "presentacion") => {
  actor.send({ type: "tipo", tipo });
  actor.send({ type: "tema", tema: "SOC-SER" });
  actor.send({ type: "subtema", subtemaId: "ffc589ac-ba53-4c31-aae5-09c85fab8a73", ciclo: 1 });
  actor.send({ type: "competencia", codigo: "empatia" });
  actor.send({ type: "texto", campo: "codigo", valor: "V-0300" });
  actor.send({ type: "texto", campo: "titulo", valor: "Escucha activa en 3 minutos" });
  actor.send({ type: "texto", campo: "descripcion", valor: "Cápsula de demostración" });
  actor.send({ type: "texto", campo: "fuenteRef", valor: "DDCS" });
  actor.send({ type: "texto", campo: "duracionMin", valor: "3" });
};

const completarPermiso = (actor: Actor) => {
  actor.send({ type: "texto", campo: "titular", valor: "DDCS" });
  actor.send({ type: "texto", campo: "otorgadoPor", valor: "Dirección de Calidad" });
  actor.send({ type: "texto", campo: "licencia", valor: "Uso interno del Distrito" });
  actor.send({
    type: "evidencia",
    evidencia: new File(["%PDF-1.4"], "autorizacion.pdf", { type: "application/pdf" }),
  });
  actor.send({ type: "declaracion", aceptada: true });
};

describe("nuevoMaterialMachine", () => {
  it("walks a YouTube video through the four steps", () => {
    const actor = createActor(nuevoMaterialMachine).start();
    completarDatos(actor, "video");
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("material");

    actor.send({ type: "texto", campo: "url", valor: "https://vimeo.com/123" });
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("material");

    actor.send({ type: "texto", campo: "url", valor: "https://youtu.be/aBcDeFgHiJk" });
    actor.send({ type: "texto", campo: "transcripcion", valor: "Transcripción de demostración." });
    actor.send({ type: "texto", campo: "autorFuente", valor: "DDCS" });
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("permiso");

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("permiso");

    completarPermiso(actor);
    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("revision");
  });

  it("builds a draft and a permit the API contract accepts", () => {
    const actor = createActor(nuevoMaterialMachine).start();
    completarDatos(actor, "video");
    actor.send({
      type: "texto",
      campo: "url",
      valor: "https://www.youtube.com/watch?v=aBcDeFgHiJk",
    });
    actor.send({ type: "texto", campo: "transcripcion", valor: "Transcripción." });
    actor.send({ type: "texto", campo: "autorFuente", valor: "DDCS" });
    completarPermiso(actor);
    const contexto = actor.getSnapshot().context;

    const datos = Schema.decodeUnknownSync(DatosContenido)(datosDelMaterial(contexto));
    const permiso = Schema.decodeUnknownSync(NuevoPermiso)({
      ...permisoDelMaterial(contexto, "2026-12-12"),
      evidenciaArchivoId: "11111111-1111-4111-8111-111111111111",
    });

    expect(datos.cuerpo.tipo === "video" && datos.cuerpo.urlExterna).toBe(
      "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk",
    );
    expect(permiso.vigenteHasta).toBeNull();
  });

  it("asks a presentation for a PDF or PPTX file under 50 MB", () => {
    const actor = createActor(nuevoMaterialMachine).start();
    completarDatos(actor, "presentacion");
    actor.send({ type: "texto", campo: "autorFuente", valor: "DDCS" });
    actor.send({ type: "archivo", archivo: new File(["x"], "foto.png", { type: "image/png" }) });
    const conImagen = faltaEnMaterial(actor.getSnapshot().context);
    actor.send({
      type: "archivo",
      archivo: new File(["%PDF-1.4"], "sesion.pdf", { type: "application/pdf" }),
    });

    expect(conImagen).toContain(
      "Ese tipo de archivo no aplica: usa PDF o el formato de Office indicado",
    );
    expect(faltaEnMaterial(actor.getSnapshot().context)).toEqual([]);
    expect(
      Schema.decodeUnknownSync(DatosContenido)(datosDelMaterial(actor.getSnapshot().context))
        .cuerpo,
    ).toMatchObject({ tipo: "presentacion", formato: "pdf" });
  });
});
