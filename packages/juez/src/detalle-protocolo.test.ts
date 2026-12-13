import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { detalleDelProtocolo } from "./detalle-protocolo.ts";
import { Punto } from "./resultado.ts";

describe("detalleDelProtocolo", () => {
  it("error de un protocolo que sale del Manual cita la página", () => {
    const punto = new Punto({
      citaManual: true,
      clave: "errorDelProtocolo",
      pagina: 43,
      protocoloId: "C14",
    });
    const detalle = Option.getOrThrow(detalleDelProtocolo(punto));
    expect(detalle.etiqueta).toBe("Qué advierte el Manual");
    expect(detalle.texto).toBe("Guiarse por la cédula, la voz o la apariencia");
    expect(detalle.pagina).toBe(43);
  });

  it("error de interpretación nuestra es Orientación y no cita página", () => {
    const punto = new Punto({
      citaManual: false,
      clave: "errorDelProtocolo",
      protocoloId: "C10",
    });
    const detalle = Option.getOrThrow(detalleDelProtocolo(punto));
    expect(detalle.etiqueta).toBe("Orientación");
    expect(detalle.texto).toBe('Hacerla esperar a "alguien más"');
    expect(detalle.pagina).toBeUndefined();
  });

  it("la etiqueta sale del protocolo y no del punto: C10 con citaManual true es Orientación", () => {
    const punto = new Punto({
      citaManual: true,
      clave: "errorDelProtocolo",
      pagina: 99,
      protocoloId: "C10",
    });
    const detalle = Option.getOrThrow(detalleDelProtocolo(punto));
    expect(detalle.etiqueta).toBe("Orientación");
    expect(detalle.pagina).toBeUndefined();
  });

  it("la página sale del protocolo: C14 con citaManual false cita el Manual", () => {
    const punto = new Punto({ citaManual: false, clave: "errorDelProtocolo", protocoloId: "C14" });
    const detalle = Option.getOrThrow(detalleDelProtocolo(punto));
    expect(detalle.etiqueta).toBe("Qué advierte el Manual");
    expect(detalle.pagina).toBe(43);
  });

  it("faltoLoPropio muestra qué pide el Manual con página", () => {
    const punto = new Punto({
      citaManual: true,
      clave: "faltoLoPropio",
      pagina: 8,
      protocoloId: "C03",
    });
    const detalle = Option.getOrThrow(detalleDelProtocolo(punto));
    expect(detalle.etiqueta).toBe("Qué pide el Manual");
    expect(detalle.texto).toBe(
      "Saludar, usar su nombre y orientarlo a la entidad que sí puede ayudar",
    );
    expect(detalle.pagina).toBe(8);
  });

  it("otros puntos, sin protocoloId o con id desconocido no tienen detalle", () => {
    expect(
      Option.isNone(detalleDelProtocolo(new Punto({ citaManual: false, clave: "reconoce" }))),
    ).toBe(true);
    expect(
      Option.isNone(detalleDelProtocolo(new Punto({ citaManual: false, clave: "trato" }))),
    ).toBe(true);
    expect(
      Option.isNone(detalleDelProtocolo(new Punto({ citaManual: false, clave: "faltoLoPropio" }))),
    ).toBe(true);
    expect(
      Option.isNone(
        detalleDelProtocolo(
          new Punto({
            citaManual: true,
            clave: "errorDelProtocolo",
            pagina: 1,
            protocoloId: "C99",
          }),
        ),
      ),
    ).toBe(true);
  });
});
