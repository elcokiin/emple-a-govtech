import { evaluarCapacidadGrafica, type EntornoHardwareGrafico } from "@govtech/ui";
import { describe, expect, it } from "vitest";

const HARDWARE_APTO: EntornoHardwareGrafico = {
  movimientoReducido: false,
  ahorroDatos: false,
  nucleosCpu: 8,
  memoriaGb: 8,
  webgl2Acelerado: true,
  renderizadorGpu: "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
};

describe("evaluarCapacidadGrafica", () => {
  it("habilita el efecto cuando el hardware tiene GPU acelerada y recursos suficientes", () => {
    expect(evaluarCapacidadGrafica(HARDWARE_APTO)).toBe(true);
  });

  it("habilita el efecto cuando el navegador omite nucleos o memoria pero WebGL2 esta acelerado", () => {
    expect(
      evaluarCapacidadGrafica({
        ...HARDWARE_APTO,
        nucleosCpu: undefined,
        memoriaGb: undefined,
        renderizadorGpu: undefined,
      }),
    ).toBe(true);
  });

  it("desactiva el efecto con prefers-reduced-motion o ahorro de datos", () => {
    expect(evaluarCapacidadGrafica({ ...HARDWARE_APTO, movimientoReducido: true })).toBe(false);
    expect(evaluarCapacidadGrafica({ ...HARDWARE_APTO, ahorroDatos: true })).toBe(false);
  });

  it("desactiva el efecto en hardware con pocos nucleos o poca memoria", () => {
    expect(evaluarCapacidadGrafica({ ...HARDWARE_APTO, nucleosCpu: 2 })).toBe(false);
    expect(evaluarCapacidadGrafica({ ...HARDWARE_APTO, memoriaGb: 2 })).toBe(false);
  });

  it("desactiva el efecto sin WebGL2 acelerado o con renderizadores por software", () => {
    expect(evaluarCapacidadGrafica({ ...HARDWARE_APTO, webgl2Acelerado: false })).toBe(false);
    expect(
      evaluarCapacidadGrafica({
        ...HARDWARE_APTO,
        renderizadorGpu: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))",
      }),
    ).toBe(false);
    expect(
      evaluarCapacidadGrafica({
        ...HARDWARE_APTO,
        renderizadorGpu: "llvmpipe (LLVM 17.0.6, 256 bits)",
      }),
    ).toBe(false);
  });
});
