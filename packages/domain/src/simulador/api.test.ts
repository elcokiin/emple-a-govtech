import { Contexto, Juicio, armarResultado } from "@govtech/juez";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { RespuestaDetalleIntento, RespuestaTerminarPractica } from "./api.ts";

const intento = {
  id: "i1",
  casoId: "c1",
  casoTitulo: "Caso",
  modo: "chat",
  estado: "evaluado",
  creadoEn: "2026-01-01T00:00:00.000Z",
  actualizadoEn: "2026-01-01T00:00:00.000Z",
} as const;

const juicio = new Juicio({
  reconoce: "si",
  responde: "no",
  explicaMotivo: "si",
  daOpcion: "si",
  siguientePaso: 3,
  terminoSinExplicar: "no",
  compruebaDudas: "si",
  irrespeto: "no",
  datoSinRespaldo: "no",
  cumplioProtocolo: "si",
  cometioError: "no",
});

describe("resultadoServidor en el contrato del simulador", () => {
  const resultado = armarResultado(
    juicio,
    new Contexto({ huboNegativa: true, huboTenso: false }),
    Option.none(),
    [],
  );

  it("terminar acepta y conserva el resultado, la evaluación sigue siendo opcional", () => {
    const codificado = Schema.encodeSync(RespuestaTerminarPractica)({
      intento,
      evaluacion: null,
      banderas: ["evaluacion_invalida"],
      resultadoServidor: resultado,
    });
    const leido = Schema.decodeUnknownSync(RespuestaTerminarPractica)(codificado);
    expect(leido.resultadoServidor?.modo).toBe("normal");
    expect(leido.evaluacion).toBeNull();
  });

  it("el resultado puede ser null y no lleva números ni códigos", () => {
    expect(
      Schema.decodeUnknownSync(RespuestaTerminarPractica)({
        intento,
        evaluacion: null,
        banderas: [],
        resultadoServidor: null,
      }).resultadoServidor,
    ).toBeNull();
    expect(
      JSON.stringify(
        Schema.encodeSync(Schema.Struct({ r: RespuestaDetalleIntento.fields.resultadoServidor }))({
          r: resultado,
        }),
      ),
    ).not.toMatch(/puntaje|total|Q\d/u);
  });

  it("exige el campo: un cliente sin resultadoServidor no decodifica", () => {
    expect(() =>
      Schema.decodeUnknownSync(RespuestaTerminarPractica)({
        intento,
        evaluacion: null,
        banderas: [],
      }),
    ).toThrow();
  });
});
