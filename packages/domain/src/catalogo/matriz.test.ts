import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { diasEntre } from "./comunes.ts";
import { ContenidoCompletado, ContenidoPublicado, EventoCatalogo } from "./eventos.ts";
import { TemaEspecifico, ejeDelTema } from "./matriz.ts";
import { PESOS_PIN_SUGERIDOS, ReglaPin, reglaVigente } from "./regla-pin.ts";

const tema = (codigo: string, eje: string) =>
  Schema.decodeUnknownSync(TemaEspecifico)({
    codigo,
    eje,
    nombre: codigo,
    poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
    modalidades: ["presencial", "virtual_sincronica", "virtual_asincronica"],
    anioMatriz: 2026,
  });

describe("matrix", () => {
  const temas = [tema("TEC-PRO", "TEC"), tema("SOC-SER", "SOC"), tema("EST-LID", "EST")];

  it("reads the axis of a topic from the matrix", () => {
    expect(ejeDelTema("SOC-SER", temas)).toBe("SOC");
    expect(ejeDelTema("EST-LID", temas)).toBe("EST");
    expect(ejeDelTema("TEC-OFE", temas)).toBeUndefined();
  });

  it("requires at least one modality and a known axis", () => {
    expect(() =>
      Schema.decodeUnknownSync(TemaEspecifico)({
        codigo: "TEC-PRO",
        eje: "TEC",
        nombre: "Protocolos",
        poblacionObjetivo: "Servidores",
        modalidades: [],
        anioMatriz: 2026,
      }),
    ).toThrow();
    expect(() => tema("XYZ-ABC", "XYZ")).toThrow();
  });
});

describe("dates", () => {
  it("counts whole days across months and years", () => {
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
    expect(diasEntre("2027-01-01", "2026-12-31")).toBe(-1);
    expect(diasEntre("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("PIN rule", () => {
  const regla = (id: string, vigenteDesde: string, vigenteHasta: string | null) =>
    Schema.decodeUnknownSync(ReglaPin)({ id, ...PESOS_PIN_SUGERIDOS, vigenteDesde, vigenteHasta });

  const r2026 = regla("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "2026-01-01", "2026-12-31");
  const r2027 = regla("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "2027-01-01", null);

  it("starts with the suggested weights (D4)", () => {
    expect(r2026.umbral).toBe(3);
    expect(r2026.pesoMicrocurso).toBe(0.5);
    expect(r2026.pesoMaterial).toBe(0);
    expect(r2026.minSesionesReales).toBe(1);
  });

  it("finds the rule in force on a date", () => {
    expect(reglaVigente([r2026, r2027], "2026-12-31")).toBe(r2026);
    expect(reglaVigente([r2026, r2027], "2027-06-01")).toBe(r2027);
    expect(reglaVigente([r2026], "2025-12-31")).toBeUndefined();
  });

  it("rejects a validity that ends before it starts", () => {
    expect(() => regla("cccccccc-cccc-4ccc-8ccc-cccccccccccc", "2027-01-01", "2026-12-31")).toThrow(
      /antes de empezar/u,
    );
  });
});

describe("events", () => {
  it("decodes a published-content event by its tag", () => {
    const publicado = ContenidoPublicado.make({
      contenidoId: "33333333-3333-4333-8333-333333333333",
      codigo: "P-2.7",
      tipo: "protocolo",
      version: 1,
      eje: "TEC",
      tema: "TEC-PRO",
      subtemaId: null,
      ciclo: 3,
      competencias: ["resolucion_conflictos", "empatia"],
    });
    const evento = Schema.decodeUnknownSync(EventoCatalogo)(
      Schema.encodeSync(EventoCatalogo)(publicado),
    );

    expect(evento._tag).toBe("ContenidoPublicado");
  });

  it("does not carry personal data in a completion event", () => {
    const completado = ContenidoCompletado.make({
      cuidadorId: "11111111-1111-4111-8111-111111111111",
      contenidoId: "33333333-3333-4333-8333-333333333333",
      tipo: "video",
      eje: "TEC",
      tema: "TEC-PRO",
      horasEquivalentes: 0.2,
      puntaje: null,
      completadoEn: "2026-12-12T20:00:00.000Z",
    });
    const conNombre = { ...completado, nombre: "Ana Pérez" };

    expect(Schema.decodeUnknownSync(EventoCatalogo)(conNombre)).not.toHaveProperty("nombre");
  });
});
