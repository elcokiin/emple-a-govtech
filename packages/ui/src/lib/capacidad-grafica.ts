import { useSyncExternalStore } from "react";

declare global {
  interface Navigator {
    readonly deviceMemory?: number;
    readonly connection?: {
      readonly saveData?: boolean;
    };
  }
}

const CONSULTA_MOVIMIENTO_REDUCIDO = "(prefers-reduced-motion: reduce)";
const NUCLEOS_MINIMOS = 4;
const MEMORIA_MINIMA_GB = 4;

const RENDERIZADORES_SOFTWARE = [
  "swiftshader",
  "llvmpipe",
  "softpipe",
  "basic render driver",
  "mesa offscreen",
  "software",
] as const;

export interface EntornoHardwareGrafico {
  readonly movimientoReducido: boolean;
  readonly ahorroDatos: boolean;
  readonly nucleosCpu: number | undefined;
  readonly memoriaGb: number | undefined;
  readonly webgl2Acelerado: boolean;
  readonly renderizadorGpu: string | undefined;
}

const esRenderizadorSoftware = (renderizador: string | undefined): boolean => {
  if (renderizador === undefined || renderizador.length === 0) return false;
  const normalizado = renderizador.toLowerCase();
  return RENDERIZADORES_SOFTWARE.some((patron) => normalizado.includes(patron));
};

/**
 * Pure capability check: returns `true` only when the device has accelerated WebGL2, enough CPU
 * and memory headroom, and the user has neither reduced-motion nor data-saver enabled.
 */
export function evaluarCapacidadGrafica(entorno: EntornoHardwareGrafico): boolean {
  if (entorno.movimientoReducido) return false;
  if (entorno.ahorroDatos) return false;
  if (entorno.nucleosCpu !== undefined && entorno.nucleosCpu < NUCLEOS_MINIMOS) return false;
  if (entorno.memoriaGb !== undefined && entorno.memoriaGb < MEMORIA_MINIMA_GB) return false;
  if (!entorno.webgl2Acelerado) return false;
  if (esRenderizadorSoftware(entorno.renderizadorGpu)) return false;
  return true;
}

interface SondaHardwareEstatico {
  readonly ahorroDatos: boolean;
  readonly nucleosCpu: number | undefined;
  readonly memoriaGb: number | undefined;
  readonly webgl2Acelerado: boolean;
  readonly renderizadorGpu: string | undefined;
}

let sondaCache: SondaHardwareEstatico | null = null;

interface ResultadoSondaWebgl2 {
  readonly webgl2Acelerado: boolean;
  readonly renderizadorGpu: string | undefined;
}

function sondearWebgl2(): ResultadoSondaWebgl2 {
  if (typeof document === "undefined") {
    return { webgl2Acelerado: false, renderizadorGpu: undefined };
  }
  try {
    const lienzo = document.createElement("canvas");
    const gl = lienzo.getContext("webgl2", {
      failIfMajorPerformanceCaveat: true,
      powerPreference: "default",
    });
    if (gl === null || gl.isContextLost()) {
      return { webgl2Acelerado: false, renderizadorGpu: undefined };
    }
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const nombre =
      info !== null ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? "") : undefined;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return {
      webgl2Acelerado: true,
      renderizadorGpu: nombre !== undefined && nombre.length > 0 ? nombre : undefined,
    };
  } catch {
    return { webgl2Acelerado: false, renderizadorGpu: undefined };
  }
}

function leerHardwareEstatico(): SondaHardwareEstatico {
  if (sondaCache !== null) return sondaCache;
  if (typeof navigator === "undefined") {
    return {
      ahorroDatos: false,
      nucleosCpu: undefined,
      memoriaGb: undefined,
      webgl2Acelerado: false,
      renderizadorGpu: undefined,
    };
  }

  const webgl = sondearWebgl2();
  const nucleos = navigator.hardwareConcurrency;
  const memoria = navigator.deviceMemory;

  sondaCache = {
    ahorroDatos: navigator.connection?.saveData === true,
    nucleosCpu: nucleos > 0 ? nucleos : undefined,
    memoriaGb: memoria !== undefined && memoria > 0 ? memoria : undefined,
    webgl2Acelerado: webgl.webgl2Acelerado,
    renderizadorGpu: webgl.renderizadorGpu,
  };
  return sondaCache;
}

const leerCapacidadActual = (): boolean => {
  if (typeof window === "undefined") return false;
  const movimientoReducido = window.matchMedia(CONSULTA_MOVIMIENTO_REDUCIDO).matches;
  return evaluarCapacidadGrafica({
    ...leerHardwareEstatico(),
    movimientoReducido,
  });
};

const leerCapacidadEnServidor = (): boolean => false;

const suscribirMovimiento = (avisar: () => void) => {
  if (typeof window === "undefined") return () => {};
  const consulta = window.matchMedia(CONSULTA_MOVIMIENTO_REDUCIDO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
};

/**
 * Returns `true` when the current browser/device can comfortably run smooth WebGL2 effects and
 * updates reactively if the user toggles `prefers-reduced-motion`.
 */
export function useHardwareAptoParaEfecto(): boolean {
  return useSyncExternalStore(suscribirMovimiento, leerCapacidadActual, leerCapacidadEnServidor);
}
