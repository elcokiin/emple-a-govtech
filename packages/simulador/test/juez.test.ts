import type { CasoSimulador, MensajePractica } from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import {
  JuezDePractica,
  JuezDemoLive,
  JuezNoDisponible,
  JuezNoDisponibleLive,
  casoImplicaNegativa,
  contextoDe,
} from "../src/index.ts";

const caso = (accionEsperada: string, situacion = "Una persona consulta."): CasoSimulador => ({
  id: "c",
  codigo: "CASO-X",
  titulo: "Caso",
  descripcion: "Descripción",
  tema: "TEC-PRO",
  ciclo: 1,
  protocoloCodigo: "P-1",
  situacion,
  accionEsperada,
  erroresComunes: [],
  personaCiudadano: "Persona",
  dificultad: "tranquilo",
  canal: "presencial",
  duracionMin: 5,
  fuenteRef: "Manual",
  competencias: [],
  pistas: [],
  frasesEvitar: [],
});

const mensaje = (rol: MensajePractica["rol"], texto: string): MensajePractica => ({
  id: crypto.randomUUID(),
  rol,
  esIa: rol === "ciudadano",
  texto,
  marcaTiempo: "0:01",
  creadoEn: new Date(0).toISOString(),
  audioUrl: null,
});

describe("contexto", () => {
  it("detects a refusal only when the expected action or the situation says so", () => {
    expect(casoImplicaNegativa(caso("Explicarle que lo que consulta no le compete."))).toBe(true);
    expect(casoImplicaNegativa(caso("Explicarle que no es posible hacer el trámite hoy."))).toBe(
      true,
    );
    expect(casoImplicaNegativa(caso("Orientarlo con claridad y cordialidad."))).toBe(false);
  });

  it("marks tension from emotion 3", () => {
    const base = caso("Orientar.");
    expect(contextoDe(base, 2).huboTenso).toBe(false);
    expect(contextoDe(base, 3).huboTenso).toBe(true);
    expect(contextoDe(base, 4).huboTenso).toBe(true);
    expect(contextoDe(base, undefined).huboTenso).toBe(false);
  });
});

describe("capas del juez", () => {
  it("the default layer always fails with JuezNoDisponible", async () => {
    const error = await Effect.gen(function* () {
      const juez = yield* JuezDePractica;
      return yield* juez.juzgar({ caso: caso("x"), transcripcion: [] }).pipe(Effect.flip);
    }).pipe(Effect.provide(JuezNoDisponibleLive), Effect.runPromise);
    expect(error).toBeInstanceOf(JuezNoDisponible);
  });

  it("the demonstration layer is deterministic", async () => {
    const transcripcion = [
      mensaje("ciudadano", "Hola"),
      mensaje("servidor", "Entiendo su molestia. Primero le explico el paso uno."),
      mensaje("ciudadano", "Bueno"),
      mensaje("servidor", "En resumen, ¿le queda alguna duda?"),
    ];
    const correr = () =>
      Effect.gen(function* () {
        const juez = yield* JuezDePractica;
        return yield* juez.juzgar({ caso: caso("Orientar."), transcripcion, emocionMaxima: 4 });
      }).pipe(Effect.provide(JuezDemoLive), Effect.runPromise);
    const primero = await correr();
    const segundo = await correr();
    expect(primero).toEqual(segundo);
    expect(primero.contexto.huboTenso).toBe(true);
    expect(primero.juicio.reconoce).toBe("si");
  });
});
