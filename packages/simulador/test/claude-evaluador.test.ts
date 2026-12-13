import type { CasoSimulador, MensajePractica } from "@govtech/domain/simulador";
import * as Effect from "effect/Effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TIMEOUT_EVALUADOR_MS, crearClaudeEvaluadorLive } from "../src/claude.ts";
import { EvaluadorPractica } from "../src/servicios.ts";

const caso: CasoSimulador = {
  id: "c",
  codigo: "CASO-X",
  titulo: "Caso",
  descripcion: "Descripción",
  tema: "TEC-PRO",
  ciclo: 1,
  protocoloCodigo: "P-1",
  situacion: "Una persona consulta.",
  accionEsperada: "Orientar con claridad.",
  erroresComunes: [],
  personaCiudadano: "Persona",
  dificultad: "tranquilo",
  canal: "presencial",
  duracionMin: 5,
  fuenteRef: "Manual",
  competencias: [],
  pistas: [],
  frasesEvitar: [],
};

const mensaje = (rol: MensajePractica["rol"], texto: string): MensajePractica => ({
  id: crypto.randomUUID(),
  rol,
  esIa: rol === "ciudadano",
  texto,
  marcaTiempo: "0:01",
  creadoEn: new Date(0).toISOString(),
  audioUrl: null,
});

const transcripcion = [mensaje("ciudadano", "Buenos días."), mensaje("servidor", "Buenos días.")];

const evaluarCon = (timeoutEvaluadorMs: number) =>
  Effect.gen(function* () {
    const evaluador = yield* EvaluadorPractica;
    return yield* evaluador.evaluar({ caso, transcripcion });
  }).pipe(
    Effect.provide(crearClaudeEvaluadorLive({ apiKey: "llave-de-prueba", timeoutEvaluadorMs })),
    Effect.runPromise,
  );

describe("evaluador de Claude: tiempo máximo", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("closes without the AI evaluation when Claude does not answer in time, instead of failing", async () => {
    let cancelada = false;
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            cancelada = true;
            reject(new DOMException("cancelada", "AbortError"));
          });
        }),
    );

    const resultado = await evaluarCon(50);

    expect(resultado.estado).toBe("invalida");
    if (resultado.estado === "invalida") {
      expect(resultado.banderas).toContain("evaluacion_invalida");
    }
    expect(cancelada).toBe(true);
  });

  it("keeps the limit under what the Azure gateway waits", () => {
    expect(TIMEOUT_EVALUADOR_MS).toBeLessThanOrEqual(10_000);
  });
});
