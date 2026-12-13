import {
  MAX_DESCRIPCION_COPILOTO,
  MAX_TURNOS_CHAT,
  type RespuestaChatCopiloto,
  SolicitudChatCopiloto,
  TurnoChat,
} from "@govtech/domain/copiloto";
import { assign, fromPromise, setup } from "xstate";
import { preguntarCopiloto } from "./api.ts";

/**
 * The copilot chat, with no React state:
 *
 *   listo ⇄ pensando
 *
 * The conversation lives only in this machine: it is gone when the screen closes. On a network
 * failure the message goes back to the field so nothing has to be typed again.
 */

/** Longest text of one turn that the contract accepts. */
export const MAX_TEXTO_TURNO = 1200;

export type TurnoPantalla =
  | { readonly id: number; readonly autor: "servidor"; readonly texto: string }
  | { readonly id: number; readonly autor: "copiloto"; readonly respuesta: RespuestaChatCopiloto };

export interface ChatContext {
  readonly turnos: ReadonlyArray<TurnoPantalla>;
  readonly borrador: string;
  /** Message waiting for its answer; empty when nothing is in flight. */
  readonly pendiente: string;
  readonly fallo: boolean;
  readonly siguienteId: number;
}

export type ChatEvento =
  | { readonly type: "escribir"; readonly texto: string }
  | { readonly type: "preguntar" }
  | { readonly type: "ejemplo"; readonly texto: string };

export function armarSolicitudChat(
  mensaje: string,
  turnos: ReadonlyArray<TurnoPantalla>,
): SolicitudChatCopiloto {
  return new SolicitudChatCopiloto({
    mensaje: mensaje.slice(0, MAX_DESCRIPCION_COPILOTO),
    historial: turnos.slice(-MAX_TURNOS_CHAT).map(
      (turno) =>
        new TurnoChat({
          autor: turno.autor,
          texto: (turno.autor === "servidor" ? turno.texto : turno.respuesta.texto).slice(
            0,
            MAX_TEXTO_TURNO,
          ),
        }),
    ),
  });
}

/** Adds the question and its answer, keeping only the last turns. */
function conIntercambio(
  context: ChatContext,
  respuesta: RespuestaChatCopiloto,
): ReadonlyArray<TurnoPantalla> {
  const pregunta: TurnoPantalla = {
    id: context.siguienteId,
    autor: "servidor",
    texto: context.pendiente,
  };
  const contestacion: TurnoPantalla = {
    id: context.siguienteId + 1,
    autor: "copiloto",
    respuesta,
  };
  return [...context.turnos, pregunta, contestacion].slice(-MAX_TURNOS_CHAT);
}

const chatActor = fromPromise<RespuestaChatCopiloto, SolicitudChatCopiloto>(({ input }) =>
  preguntarCopiloto(input),
);

const actores = { chat: chatActor };

const chatSetup = setup<ChatContext, ChatEvento, typeof actores>({ actors: actores });

export const chatMachine = chatSetup.createMachine({
  id: "chat-copiloto",
  initial: "listo",
  context: { turnos: [], borrador: "", pendiente: "", fallo: false, siguienteId: 0 },
  states: {
    listo: {
      on: {
        escribir: { actions: assign(({ event }) => ({ borrador: event.texto })) },
        preguntar: {
          guard: ({ context }) => context.borrador.trim() !== "",
          target: "pensando",
          actions: assign(({ context }) => ({
            pendiente: context.borrador.trim().slice(0, MAX_DESCRIPCION_COPILOTO),
            borrador: "",
            fallo: false,
          })),
        },
        ejemplo: {
          target: "pensando",
          actions: assign(({ event }) => ({ pendiente: event.texto, fallo: false })),
        },
      },
    },

    pensando: {
      invoke: {
        src: "chat",
        input: ({ context }) => armarSolicitudChat(context.pendiente, context.turnos),
        onDone: {
          target: "listo",
          actions: assign(({ context, event }) => ({
            turnos: conIntercambio(context, event.output),
            siguienteId: context.siguienteId + 2,
            pendiente: "",
          })),
        },
        onError: {
          target: "listo",
          actions: assign(({ context }) => ({
            borrador: context.borrador === "" ? context.pendiente : context.borrador,
            pendiente: "",
            fallo: true,
          })),
        },
      },
    },
  },
});
