import * as Result from "effect/Result";
import { describe, expect, it } from "vitest";
import type { EstadoContenido } from "./contenido.ts";
import { siguienteEstado, verificarRevisor } from "./flujo.ts";
import type { AccionRevision } from "./revision.ts";

const llegaA = (estado: EstadoContenido, accion: AccionRevision) => {
  const resultado = siguienteEstado(estado, accion);
  return Result.isSuccess(resultado) ? resultado.success : resultado.failure._tag;
};

describe("approval flow", () => {
  it("follows borrador → revision → publicado → retirado", () => {
    expect(llegaA("borrador", "enviar_revision")).toBe("revision");
    expect(llegaA("revision", "publicar")).toBe("publicado");
    expect(llegaA("publicado", "retirar")).toBe("retirado");
  });

  it("lets the reviewer send a draft back, and a published version start a new draft", () => {
    expect(llegaA("revision", "devolver")).toBe("borrador");
    expect(llegaA("publicado", "nueva_version")).toBe("borrador");
  });

  it("does not skip review or bring back retired content", () => {
    expect(llegaA("borrador", "publicar")).toBe("TransicionNoPermitida");
    expect(llegaA("retirado", "publicar")).toBe("TransicionNoPermitida");
    expect(llegaA("retirado", "nueva_version")).toBe("TransicionNoPermitida");
    expect(llegaA("revision", "enviar_revision")).toBe("TransicionNoPermitida");
  });

  it("does not let the author approve their own content", () => {
    const contenido = { id: "c1", autorId: "autor" };

    expect(Result.isFailure(verificarRevisor(contenido, "autor"))).toBe(true);
    expect(Result.isSuccess(verificarRevisor(contenido, "revisor"))).toBe(true);
  });
});
