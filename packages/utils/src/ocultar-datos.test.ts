import { describe, expect, it } from "vitest";
import { ocultarDatosPersonales } from "./ocultar-datos.ts";

describe("ocultarDatosPersonales", () => {
  it("hides an e-mail", () => {
    expect(ocultarDatosPersonales("Escríbame a gloria.perez@correo.com")).toBe(
      "Escríbame a [correo]",
    );
  });

  it("hides a Bogotá address", () => {
    expect(ocultarDatosPersonales("Vivo en la Calle 45 # 12-30, Chapinero")).toBe(
      "Vivo en la [dirección], Chapinero",
    );
    expect(ocultarDatosPersonales("Cra. 7 No. 32-16")).toBe("[dirección]");
  });

  it("hides mobile and landline numbers", () => {
    expect(ocultarDatosPersonales("Mi celular es 310 555 12 34")).toBe("Mi celular es [teléfono]");
    expect(ocultarDatosPersonales("Llame al +57 3105551234")).toBe("Llame al [teléfono]");
    expect(ocultarDatosPersonales("Fijo: 601 555 1234")).toBe("Fijo: [teléfono]");
  });

  it("hides an ID number written with or without dots", () => {
    expect(ocultarDatosPersonales("Cédula 1.023.456.789")).toBe("Cédula [documento]");
    expect(ocultarDatosPersonales("Mi cédula es 52123456")).toBe("Mi cédula es [documento]");
  });

  it("keeps amounts, years and short numbers", () => {
    const texto = "Me cobraron $1.200.000 en 2026 por 3 certificados";
    expect(ocultarDatosPersonales(texto)).toBe(texto);
  });
});
