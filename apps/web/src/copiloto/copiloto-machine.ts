import type {
  EstadoAnimo,
  RespuestaCierre,
  RespuestaCopiloto,
  SituacionCopiloto,
} from "@govtech/domain/copiloto";
import { assign, fromPromise, setup } from "xstate";
import { enviarCierreCopiloto, pedirGuiaCopiloto } from "./api.ts";

/**
 * The live copilot, with no React state:
 *
 *   eligiendo → cargando → guia (pregunta → enviando → respondido)
 *                       ↘ fallo (aviso + tarjetas fijas)
 *   ayuda (tarjetas fijas, sin API) se abre desde cualquier estado
 *
 * Nothing is stored: the situation and the answer live only in this machine.
 */

export interface CopilotoContext {
  readonly situacion: SituacionCopiloto | null;
  readonly respuesta: RespuestaCopiloto | null;
  readonly cierre: RespuestaCierre | null;
  readonly errorCierre: string;
}

export type CopilotoEvento =
  | { readonly type: "elegir"; readonly situacion: SituacionCopiloto }
  | { readonly type: "ayudaAhora" }
  | { readonly type: "volver" }
  | { readonly type: "reintentar" }
  | { readonly type: "cerrar"; readonly estado: EstadoAnimo };

export const ERROR_DE_CIERRE_COPILOTO =
  "No pudimos enviar tu respuesta. Puedes intentarlo otra vez o abrir las tarjetas de ayuda.";

const guiaActor = fromPromise<RespuestaCopiloto, { readonly situacion: SituacionCopiloto }>(
  ({ input }) => pedirGuiaCopiloto({ situacion: input.situacion }),
);

const cierreActor = fromPromise<RespuestaCierre, { readonly estado: EstadoAnimo }>(({ input }) =>
  enviarCierreCopiloto({ estado: input.estado }),
);

const actores = { guia: guiaActor, cierre: cierreActor };

const estadoInicial = (): CopilotoContext => ({
  situacion: null,
  respuesta: null,
  cierre: null,
  errorCierre: "",
});

const copilotoSetup = setup<CopilotoContext, CopilotoEvento, typeof actores>({
  actors: actores,
});

/** The copilot machine. Both network calls are injectable actors, so it is tested without a server. */
export const copilotoMachine = copilotoSetup.createMachine({
  id: "copiloto",
  initial: "eligiendo",
  context: estadoInicial(),
  states: {
    eligiendo: {
      on: {
        elegir: {
          target: "cargando",
          actions: assign(({ event }) => ({
            situacion: event.situacion,
            respuesta: null,
            cierre: null,
            errorCierre: "",
          })),
        },
      },
    },

    cargando: {
      invoke: {
        src: "guia",
        input: ({ context }) => ({
          situacion: context.situacion ?? "persona-molesta",
        }),
        onDone: {
          target: "guia",
          actions: assign(({ event }) => ({ respuesta: event.output })),
        },
        onError: { target: "fallo" },
      },
    },

    /** The API failed: a notice plus the fixed cards. Never an empty screen. */
    fallo: {
      on: {
        reintentar: "cargando",
      },
    },

    guia: {
      initial: "pregunta",
      states: {
        pregunta: {
          on: {
            cerrar: "enviando",
          },
        },
        enviando: {
          invoke: {
            src: "cierre",
            input: ({ event }) => ({
              estado: event.type === "cerrar" ? event.estado : "bien",
            }),
            onDone: {
              target: "respondido",
              actions: assign(({ event }) => ({
                cierre: event.output,
                errorCierre: "",
              })),
            },
            onError: {
              target: "pregunta",
              actions: assign({ errorCierre: ERROR_DE_CIERRE_COPILOTO }),
            },
          },
        },
        respondido: {},
      },
    },

    /** Fixed cards, no request. Works with the API down. */
    ayuda: {},
  },
  on: {
    ayudaAhora: { target: ".ayuda" },
    volver: {
      target: ".eligiendo",
      actions: assign(() => estadoInicial()),
    },
  },
});
