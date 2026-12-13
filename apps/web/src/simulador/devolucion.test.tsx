import type { CasoSimulador, EvaluacionIa, IntentoPractica } from "@govtech/domain/simulador";
import { Contexto, Juicio, armarResultado } from "@govtech/juez";
import * as Option from "effect/Option";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VistaDevolucion } from "./devolucion.tsx";

const caso: CasoSimulador = {
  id: "caso-1",
  codigo: "CASO-1.3",
  titulo: "Rey pide ayuda",
  descripcion: "Descripción",
  tema: "TEC-PRO",
  ciclo: 2,
  protocoloCodigo: "P-1.3",
  situacion: "Situación",
  accionEsperada: "Acción",
  erroresComunes: [],
  personaCiudadano: "Rey",
  dificultad: "tranquilo",
  canal: "presencial",
  duracionMin: 5,
  fuenteRef: "Manual",
  competencias: [],
  pistas: [],
  frasesEvitar: [],
};

const intento: IntentoPractica = {
  id: "i1",
  casoId: "caso-1",
  casoTitulo: "Rey pide ayuda",
  modo: "chat",
  estado: "evaluado",
  creadoEn: "2026-01-01T00:00:00.000Z",
  actualizadoEn: "2026-01-01T00:00:00.000Z",
};

const juicio = new Juicio({
  reconoce: "si",
  responde: "no",
  explicaMotivo: "si",
  daOpcion: "si",
  siguientePaso: 3,
  terminoSinExplicar: "no",
  compruebaDudas: "si",
  irrespeto: "no",
  datoSinRespaldo: "si",
  cumplioProtocolo: "si",
  cometioError: "no",
});

const resultado = armarResultado(
  juicio,
  new Contexto({ huboNegativa: true, huboTenso: false }),
  Option.none(),
  [],
);

const evaluacion: EvaluacionIa = {
  criterios: [
    { id: "empatia", puntaje: 81, evidencia: "Entiendo.", sugerencia: "Sigue así." },
    { id: "claridad", puntaje: 72, evidencia: "Primero.", sugerencia: "Sigue así." },
    { id: "informacion_correcta", puntaje: 66, evidencia: "Radicado.", sugerencia: "Verifica." },
    { id: "cierre", puntaje: 70, evidencia: "Algo más.", sugerencia: "Cierra." },
  ],
  total: 73,
  momentos: [],
  banderas: [],
  confianza: 0.9,
  modelo: "mock",
  versionRubrica: "1",
};

describe("VistaDevolucion", () => {
  it("shows the judge's result without grades, bars or question codes", () => {
    const html = renderToStaticMarkup(
      <VistaDevolucion
        datos={{ caso, intento, evaluacion: null, banderas: [], resultadoServidor: resultado }}
      />,
    );
    expect(html).toContain("Tu mentora revisará esta práctica");
    expect(html).toContain("Otra forma de decirlo");
    expect(html).toContain("Practicar esto");
    expect(html).toContain("Practicar otra vez");
    expect(html).toContain("Terminar");
    expect(html).not.toContain("Resultado de tu práctica");
    expect(html).not.toContain("Por criterio");
    expect(html).not.toMatch(/role="progressbar"|aria-valuenow/u);
    expect(html).not.toMatch(/\bQ\d{1,2}\b/u);
    expect(html).not.toMatch(/\b\d{2,3}\s*(\/\s*100|%|puntos)/u);
  });

  it("does not leak the numeric grade even when the server sent it", () => {
    const html = renderToStaticMarkup(
      <VistaDevolucion
        datos={{
          caso,
          intento,
          evaluacion: evaluacion,
          banderas: [],
          resultadoServidor: resultado,
        }}
      />,
    );
    expect(html).not.toContain("73");
    expect(html).not.toContain("Por criterio");
  });

  it("falls back to the old numeric screen when there is no result", () => {
    const html = renderToStaticMarkup(
      <VistaDevolucion
        datos={{
          caso,
          intento,
          evaluacion: evaluacion,
          banderas: [],
          resultadoServidor: null,
        }}
      />,
    );
    expect(html).toContain("Resultado de tu práctica");
    expect(html).toContain("Por criterio");
  });
});
