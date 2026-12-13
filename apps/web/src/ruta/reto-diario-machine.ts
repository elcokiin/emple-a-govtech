import type { Contenido, OpcionTarjeta } from "@govtech/domain/catalogo";
import { assign, setup } from "xstate";

export const TAMANO_RETO_DIARIO = 5;

export interface TarjetaReto {
  readonly id: string;
  readonly codigo: string;
  readonly tema: string;
  readonly fuenteRef: string;
  readonly protocoloCodigo: string | null;
  readonly formato: "opcion" | "vf" | "frase" | "situacion";
  readonly enunciado: string;
  readonly opciones: ReadonlyArray<typeof OpcionTarjeta.Type>;
  readonly correctas: ReadonlyArray<string>;
  readonly explicacion: string;
}

export interface RespuestaReto {
  readonly tarjetaId: string;
  readonly elegida: string;
  readonly acierto: boolean;
}

/** Extracts published Reto Diario cards from the catalog without any type assertions. */
export function extraerTarjetas(contenidos: ReadonlyArray<Contenido>): ReadonlyArray<TarjetaReto> {
  const tarjetas: Array<TarjetaReto> = [];
  for (const contenido of contenidos) {
    if (contenido.cuerpo.tipo !== "tarjeta") {
      continue;
    }
    tarjetas.push({
      id: contenido.id,
      codigo: contenido.codigo,
      tema: contenido.clasificacion.tema,
      fuenteRef: contenido.fuenteRef,
      protocoloCodigo: contenido.cuerpo.protocoloCodigo,
      formato: contenido.cuerpo.formato,
      enunciado: contenido.cuerpo.enunciado,
      opciones: contenido.cuerpo.opciones,
      correctas: contenido.cuerpo.correctas,
      explicacion: contenido.cuerpo.explicacion,
    });
  }
  return tarjetas;
}

/** Deterministic daily index (Bogotá date `YYYY-MM-DD`) so every day brings a fresh set of cards. */
function desplazamientoDelDia(fechaIso: string): number {
  let hash = 0;
  for (const caracter of fechaIso) {
    hash = (hash * 31 + caracter.charCodeAt(0)) % 10_000;
  }
  return hash;
}

export function fechaHoyBogota(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

/** Picks up to `maximo` distinct cards for today's date and current round number. */
export function seleccionarTarjetasDelDia(
  todas: ReadonlyArray<TarjetaReto>,
  fechaIso: string,
  ronda: number,
  maximo = TAMANO_RETO_DIARIO,
): ReadonlyArray<TarjetaReto> {
  if (todas.length === 0) {
    return [];
  }
  const cantidad = Math.min(maximo, todas.length);
  const inicio = (desplazamientoDelDia(fechaIso) + ronda * cantidad) % todas.length;
  const elegidas: Array<TarjetaReto> = [];
  for (let i = 0; i < cantidad; i += 1) {
    const tarjeta = todas[(inicio + i) % todas.length];
    if (tarjeta !== undefined) {
      elegidas.push(tarjeta);
    }
  }
  return elegidas;
}

export interface RetoContext {
  readonly tarjetas: ReadonlyArray<TarjetaReto>;
  readonly indice: number;
  readonly seleccion: string | null;
  readonly aciertos: number;
  readonly respuestas: ReadonlyArray<RespuestaReto>;
  readonly ronda: number;
}

export type RetoEvent =
  | { readonly type: "elegir"; readonly opcionId: string }
  | { readonly type: "comprobar" }
  | { readonly type: "siguiente" }
  | { readonly type: "otraRonda"; readonly tarjetas: ReadonlyArray<TarjetaReto> };

export interface RetoInput {
  readonly tarjetas: ReadonlyArray<TarjetaReto>;
}

const tarjetaActual = (context: RetoContext): TarjetaReto | undefined =>
  context.tarjetas[context.indice];

type AccionesReto = {
  readonly guardarSeleccion: undefined;
  readonly evaluarActual: undefined;
  readonly avanzarTarjeta: undefined;
  readonly iniciarOtraRonda: undefined;
};

type GuardasReto = {
  readonly tieneSeleccion: undefined;
  readonly esUltimaTarjeta: undefined;
};

const retoDiarioSetup = setup<
  RetoContext,
  RetoEvent,
  {},
  {},
  AccionesReto,
  GuardasReto,
  never,
  string,
  RetoInput
>({
  guards: {
    tieneSeleccion: ({ context }) => context.seleccion !== null,
    esUltimaTarjeta: ({ context }) => context.indice + 1 >= context.tarjetas.length,
  },
  actions: {
    guardarSeleccion: assign({
      seleccion: ({ event }) => (event.type === "elegir" ? event.opcionId : null),
    }),
    evaluarActual: assign(({ context }) => {
      const actual = tarjetaActual(context);
      const elegida = context.seleccion;
      if (actual === undefined || elegida === null) {
        return {};
      }
      const acierto = actual.correctas.includes(elegida);
      return {
        aciertos: acierto ? context.aciertos + 1 : context.aciertos,
        respuestas: [...context.respuestas, { tarjetaId: actual.id, elegida, acierto }],
      };
    }),
    avanzarTarjeta: assign({
      indice: ({ context }) => context.indice + 1,
      seleccion: () => null,
    }),
    iniciarOtraRonda: assign(({ context, event }) => {
      if (event.type !== "otraRonda") {
        return {};
      }
      return {
        tarjetas: event.tarjetas,
        indice: 0,
        seleccion: null,
        aciertos: 0,
        respuestas: [],
        ronda: context.ronda + 1,
      };
    }),
  },
});

export const retoDiarioMachine = retoDiarioSetup.createMachine({
  id: "retoDiario",
  initial: "respondiendo",
  context: ({ input }) => ({
    tarjetas: input.tarjetas,
    indice: 0,
    seleccion: null,
    aciertos: 0,
    respuestas: [],
    ronda: 0,
  }),
  states: {
    respondiendo: {
      on: {
        elegir: {
          actions: "guardarSeleccion",
        },
        comprobar: {
          guard: "tieneSeleccion",
          target: "revisando",
          actions: "evaluarActual",
        },
      },
    },
    revisando: {
      on: {
        siguiente: [
          {
            guard: "esUltimaTarjeta",
            target: "completado",
          },
          {
            target: "respondiendo",
            actions: "avanzarTarjeta",
          },
        ],
      },
    },
    completado: {
      on: {
        otraRonda: {
          target: "respondiendo",
          actions: "iniciarOtraRonda",
        },
      },
    },
  },
});
