import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { PermisoUso, estadoPermiso, permiteUso, versionesActuales } from "./permiso.ts";

const PRIMERO = "55555555-5555-4555-8555-555555555555";
const SEGUNDO = "66666666-6666-4666-8666-666666666666";

const base = {
  id: PRIMERO,
  contenidoId: "77777777-7777-4777-8777-777777777777",
  version: 1,
  versionAnteriorId: null,
  tipo: "plataforma_externa",
  titular: "DDCS",
  otorgadoPor: "Directora DDCS",
  alcance: ["mostrar"],
  licenciaCondiciones: "Uso interno del Distrito, sin fines comerciales",
  evidenciaArchivoId: "88888888-8888-4888-8888-888888888888",
  declaracionAceptada: true,
  otorgadoEn: "2026-12-12",
  vigenteHasta: "2027-12-31",
  revocadoEn: null,
  motivoRevocacion: null,
  registradoPor: "11111111-1111-4111-8111-111111111111",
  registradoEn: "2026-12-12T20:00:00.000Z",
};

const permiso = Schema.decodeUnknownSync(PermisoUso);

describe("PermisoUso", () => {
  it("requires the accepted declaration of the person responsible (D5)", () => {
    expect(() => permiso({ ...base, declaracionAceptada: false })).toThrow();
  });

  it("requires evidence", () => {
    expect(() => permiso({ ...base, evidenciaArchivoId: null })).toThrow();
  });

  it("requires a reason to revoke", () => {
    expect(() => permiso({ ...base, revocadoEn: "2026-12-13T10:00:00.000Z" })).toThrow(/motivo/u);
  });

  it("rejects a validity that ends before it is granted", () => {
    expect(() => permiso({ ...base, vigenteHasta: "2026-12-01" })).toThrow(/antes de otorgarse/u);
  });

  it("links every version after the first to the previous one", () => {
    expect(() => permiso({ ...base, version: 2 })).toThrow(/versión anterior/u);
    expect(() => permiso({ ...base, versionAnteriorId: SEGUNDO })).toThrow(/versión anterior/u);
  });
});

describe("estadoPermiso", () => {
  it("is computed from the dates", () => {
    const vence = permiso({ ...base, vigenteHasta: "2027-01-31" });

    expect(estadoPermiso(vence, "2026-12-12")).toBe("vigente");
    expect(estadoPermiso(vence, "2027-01-01")).toBe("por_vencer");
    expect(estadoPermiso(vence, "2027-01-31")).toBe("por_vencer");
    expect(estadoPermiso(vence, "2027-02-01")).toBe("vencido");
  });

  it("never expires without an end date, and revoked wins over everything", () => {
    expect(estadoPermiso(permiso({ ...base, vigenteHasta: null }), "2030-01-01")).toBe("vigente");
    const revocado = permiso({
      ...base,
      revocadoEn: "2026-12-13T10:00:00.000Z",
      motivoRevocacion: "El titular retiró la autorización",
    });
    expect(estadoPermiso(revocado, "2026-12-14")).toBe("revocado");
  });
});

describe("permiteUso", () => {
  it("only allows what the scope includes", () => {
    const soloMostrar = [permiso(base)];

    expect(permiteUso(soloMostrar, "mostrar", "2026-12-12")).toBe(true);
    expect(permiteUso(soloMostrar, "descargar", "2026-12-12")).toBe(false);
    expect(permiteUso(soloMostrar, "fuente_ia", "2026-12-12")).toBe(false);
  });

  it("stops allowing anything once the permit expires", () => {
    expect(permiteUso([permiso(base)], "mostrar", "2028-01-01")).toBe(false);
  });

  it("decides with the latest version only", () => {
    const original = permiso({ ...base, alcance: ["mostrar", "descargar"] });
    const reemplazo = permiso({ ...base, id: SEGUNDO, version: 2, versionAnteriorId: PRIMERO });

    expect(versionesActuales([original, reemplazo])).toEqual([reemplazo]);
    expect(permiteUso([original, reemplazo], "descargar", "2026-12-12")).toBe(false);
  });
});
