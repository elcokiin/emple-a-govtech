import {
  type BanderaIa,
  type CasoSimulador,
  type EmocionCiudadano,
  type EvaluacionIa,
  type IntentoPractica,
  type MensajePractica,
  type ModoPractica,
  type RespuestaIniciarPractica,
  type RespuestaTerminarPractica,
  type RespuestaTurnoPractica,
  SesionVoz,
  VOZ_MOTIVO_TEXTO,
  type VozMotivo,
} from "@govtech/domain/simulador";
import type { Resultado as ResultadoJuez } from "@govtech/juez";
import * as Schema from "effect/Schema";
import { assign, fromCallback, fromPromise, raise, sendTo, setup } from "xstate";
import {
  enviarTurnoPracticaJson,
  ErrorSimulador,
  iniciarPracticaJson,
  pedirSesionVozJson,
  terminarPracticaJson,
} from "./api.ts";
import {
  type ControlEscucha,
  crearReproductorAudio,
  crearSesionEscucha,
  GUION_DEMO,
  type Reproductor,
} from "./voz-cliente.ts";

/**
 * One practice, from the case brief to the private feedback, with no React state:
 *
 *   iniciando → contexto → chat ⇄ voz → finalizando → devolucion
 *
 * The network lives in injectable actors (`iniciar`, `turno`, `terminar`), so the behavior is tested
 * without a server. The voice session and its clock are actors too: no `useEffect` owns them.
 */

export type EstadoVoz = "lista" | "escuchando" | "procesando";

export interface EntradaPractica {
  readonly casoId: string;
  readonly modoInicial: ModoPractica;
  readonly usuario: string;
}

export interface PracticaContext {
  readonly casoId: string;
  readonly modoInicial: ModoPractica;
  readonly usuario: string;
  readonly intento: IntentoPractica | null;
  readonly caso: CasoSimulador | null;
  readonly mensajes: ReadonlyArray<MensajePractica>;
  readonly emocion: EmocionCiudadano;
  readonly listo: boolean;
  readonly borrador: string;
  readonly pistasMostradas: number;
  readonly errorInicio: string;
  readonly errorTurno: string;
  readonly aviso: string;
  readonly segundosLlamada: number;
  readonly vozEstado: EstadoVoz;
  readonly parcial: string;
  /** What the person said before muting the microphone mid-sentence (HU-04 criterion 5). */
  readonly textoRetenido: string;
  readonly micApagado: boolean;
  readonly altavozSilenciado: boolean;
  readonly hablandoIa: boolean;
  readonly nivelMic: number;
  readonly evaluacion: EvaluacionIa | null;
  readonly banderas: ReadonlyArray<BanderaIa>;
  /** What the judge built for the servant; null when the server sent none. */
  readonly resultadoServidor: ResultadoJuez | null;
  /** Where to go back if asking for the feedback fails. */
  readonly faseAnterior: "chat" | "voz";
}

export type PracticaEvento =
  | { readonly type: "empezarChat" }
  | { readonly type: "empezarVoz" }
  | { readonly type: "escribir"; readonly texto: string }
  | { readonly type: "pedirPista" }
  | { readonly type: "cerrarAviso" }
  | { readonly type: "enviar" }
  | { readonly type: "cambiarAVoz" }
  | { readonly type: "cambiarAChat" }
  | { readonly type: "terminar" }
  | { readonly type: "reintentar" }
  | { readonly type: "alternarEscucha" }
  | { readonly type: "alternarMic" }
  | { readonly type: "alternarAltavoz" }
  | { readonly type: "parcialVoz"; readonly texto: string }
  | { readonly type: "finalVoz"; readonly texto: string }
  | { readonly type: "nivelVoz"; readonly nivel: number }
  | { readonly type: "turnoVozConfirmado" }
  | { readonly type: "falloVoz"; readonly motivo: VozMotivo }
  | { readonly type: "hablandoIa"; readonly hablando: boolean }
  | { readonly type: "tic" }
  | { readonly type: "falloDeCierre" };

export interface EntradaIniciar {
  readonly casoId: string;
  readonly modo: ModoPractica;
  readonly usuario: string;
}

export interface EntradaTurno {
  readonly intentoId: string;
  readonly texto: string;
  readonly modo: ModoPractica;
  readonly usuario: string;
}

export interface EntradaTerminar {
  readonly intentoId: string;
  readonly usuario: string;
}

export interface EntradaVozActor {
  readonly refId: string;
  readonly usuario: string;
  readonly guion: ReadonlyArray<string>;
}

export type EventoDeVoz =
  | { readonly type: "empezar" }
  | { readonly type: "detener" }
  | { readonly type: "pausar" }
  | { readonly type: "cancelar" }
  | { readonly type: "decir"; readonly urls: ReadonlyArray<string> }
  | { readonly type: "silenciar"; readonly silenciado: boolean };

const MENSAJE_GENERICO = "No pudimos hablar con el simulador. Inténtalo otra vez.";
export const ERROR_DE_CIERRE =
  "No pudimos preparar tu devolución. Tu conversación sigue aquí; inténtalo otra vez.";

const esErrorSimulador = (error: unknown): error is ErrorSimulador =>
  error instanceof ErrorSimulador;

const mensajeDeError = (error: ErrorSimulador | undefined): string =>
  error === undefined ? MENSAJE_GENERICO : error.mensaje;

const unir = (previo: string, nuevo: string): string =>
  `${previo} ${nuevo}`.replace(/\s+/gu, " ").trim();

/** The citizen's mood starts where the case's difficulty says: never from their population. */
export const emocionInicial = (caso: CasoSimulador): EmocionCiudadano => {
  switch (caso.dificultad) {
    case "exaltado":
      return 4;
    case "predispuesto":
      return 3;
    case "tranquilo":
      return 2;
    default:
      return 3;
  }
};

export const turnosDelServidor = (context: PracticaContext): number =>
  context.mensajes.filter((mensaje) => mensaje.rol === "servidor").length;

const audioDe = (mensajes: ReadonlyArray<MensajePractica>): ReadonlyArray<string> =>
  mensajes.flatMap((mensaje) => (mensaje.audioUrl === null ? [] : [mensaje.audioUrl]));

/** Without a provider (or without the API) the demo still speaks: it reads the case's hints. */
const SESION_SIMULADA = Schema.decodeUnknownSync(SesionVoz)({
  proveedor: "simulada",
  token: "demo-local",
  expiraEn: "",
  vozId: null,
  simulada: true,
});

const rotar = (guion: ReadonlyArray<string>, indice: number): ReadonlyArray<string> => {
  if (guion.length === 0) {
    return GUION_DEMO;
  }
  const inicio = indice % guion.length;
  return [...guion.slice(inicio), ...guion.slice(0, inicio)];
};

const vozActor = fromCallback<EventoDeVoz, EntradaVozActor>(({ input, receive, sendBack }) => {
  let vivo = true;
  let sesion: SesionVoz | undefined;
  let pidiendoSesion = false;
  let control: ControlEscucha | undefined;
  let reproductor: Reproductor | undefined;
  let quiereEscuchar = false;
  let indice = 0;

  const soltar = () => {
    if (control === undefined) {
      return;
    }
    const actual = control;
    control = undefined;
    actual.cancelar();
  };

  const abrir = () => {
    if (!vivo || sesion === undefined || control !== undefined) {
      return;
    }
    const sesionActual = sesion;
    if (!sesionActual.simulada) {
      // ElevenLabs single-use realtime tokens are consumed on WebSocket open; request a fresh one next turn.
      sesion = undefined;
    }
    const guion = rotar(input.guion, indice);
    indice += 1;
    control = crearSesionEscucha({
      sesion: sesionActual,
      guionRespaldo: guion,
      onParcial: (texto) => sendBack({ type: "parcialVoz", texto }),
      onNivel: (nivel) => sendBack({ type: "nivelVoz", nivel }),
      onFinal: (texto) => {
        control = undefined;
        sendBack({ type: "finalVoz", texto });
      },
      onFallo: (motivo) => {
        control = undefined;
        sendBack({ type: "falloVoz", motivo });
      },
    });
  };

  const solicitarSesion = () => {
    if (!vivo || pidiendoSesion) {
      return;
    }
    pidiendoSesion = true;
    pedirSesionVozJson(input.refId, input.usuario).then(
      (credencial) => {
        pidiendoSesion = false;
        if (!vivo) {
          return;
        }
        sesion = credencial;
        if (quiereEscuchar) {
          abrir();
        }
      },
      () => {
        pidiendoSesion = false;
        if (!vivo) {
          return;
        }
        sesion = SESION_SIMULADA;
        if (quiereEscuchar) {
          abrir();
        }
      },
    );
  };

  solicitarSesion();

  reproductor = crearReproductorAudio({
    onHablando: (hablando) => sendBack({ type: "hablandoIa", hablando }),
  });

  receive((evento) => {
    switch (evento.type) {
      case "empezar": {
        quiereEscuchar = true;
        if (sesion !== undefined) {
          abrir();
        } else {
          solicitarSesion();
        }
        return;
      }
      case "detener": {
        quiereEscuchar = false;
        if (control !== undefined) {
          const actual = control;
          control = undefined;
          actual.terminar();
        }
        return;
      }
      case "pausar": {
        quiereEscuchar = false;
        if (control !== undefined) {
          const actual = control;
          control = undefined;
          actual.detener();
        }
        return;
      }
      case "cancelar": {
        quiereEscuchar = false;
        soltar();
        return;
      }
      case "decir": {
        reproductor?.reproducir(evento.urls);
        return;
      }
      case "silenciar": {
        if (evento.silenciado) {
          reproductor?.detener();
        }
        return;
      }
      default:
        return;
    }
  });

  return () => {
    vivo = false;
    soltar();
    reproductor?.detener();
    reproductor = undefined;
    sesion = undefined;
  };
});

const relojActor = fromCallback(({ sendBack }) => {
  const id = window.setInterval(() => sendBack({ type: "tic" }), 1000);
  return () => window.clearInterval(id);
});

const iniciarActor = fromPromise<RespuestaIniciarPractica, EntradaIniciar>(({ input }) =>
  iniciarPracticaJson({ casoId: input.casoId, modo: input.modo }, input.usuario),
);

const turnoActor = fromPromise<RespuestaTurnoPractica, EntradaTurno>(({ input }) =>
  enviarTurnoPracticaJson(input.intentoId, { texto: input.texto, modo: input.modo }, input.usuario),
);

const terminarActor = fromPromise<RespuestaTerminarPractica, EntradaTerminar>(({ input }) =>
  terminarPracticaJson(input.intentoId, input.usuario),
);

const actores = {
  iniciar: iniciarActor,
  turno: turnoActor,
  terminar: terminarActor,
  voz: vozActor,
  reloj: relojActor,
};

type GuardasPractica = {
  readonly puedeEnviar: undefined;
  readonly puedeTerminar: undefined;
  readonly puedeConfirmarVoz: undefined;
  readonly hayPista: undefined;
};

const estadoInicial = (input: EntradaPractica): PracticaContext => ({
  casoId: input.casoId,
  modoInicial: input.modoInicial,
  usuario: input.usuario,
  intento: null,
  caso: null,
  mensajes: [],
  emocion: 3,
  listo: false,
  borrador: "",
  pistasMostradas: 0,
  errorInicio: "",
  errorTurno: "",
  aviso: "",
  segundosLlamada: 0,
  vozEstado: "lista",
  parcial: "",
  textoRetenido: "",
  micApagado: false,
  altavozSilenciado: false,
  hablandoIa: false,
  nivelMic: 0,
  evaluacion: null,
  resultadoServidor: null,
  banderas: [],
  faseAnterior: "chat",
});

const practicaSetup = setup<
  PracticaContext,
  PracticaEvento,
  typeof actores,
  {},
  {},
  GuardasPractica,
  never,
  string,
  EntradaPractica
>({
  actors: actores,
  guards: {
    puedeEnviar: ({ context }) => context.borrador.trim().length > 0 && !context.listo,
    puedeTerminar: ({ context }) => context.listo || turnosDelServidor(context) >= 1,
    puedeConfirmarVoz: ({ context }) =>
      !context.listo && unir(context.textoRetenido, context.parcial).length > 0,
    hayPista: ({ context }) =>
      context.caso !== null && context.pistasMostradas < context.caso.pistas.length,
  },
});

/** The practice machine. Every network call and every timer is an injectable actor. */
export const practicaMachine = practicaSetup.createMachine({
  id: "practica",
  initial: "iniciando",
  context: ({ input }) => estadoInicial(input),
  states: {
    iniciando: {
      invoke: {
        src: "iniciar",
        input: ({ context }) => ({
          casoId: context.casoId,
          modo: context.modoInicial,
          usuario: context.usuario,
        }),
        onDone: {
          target: "contexto",
          actions: assign(({ event }) => ({
            intento: event.output.intento,
            caso: event.output.caso,
            mensajes: event.output.mensajes,
            emocion: emocionInicial(event.output.caso),
            errorInicio: "",
          })),
        },
        onError: {
          target: "errorInicio",
          actions: assign(({ event }) => ({
            errorInicio: mensajeDeError(esErrorSimulador(event.error) ? event.error : undefined),
          })),
        },
      },
    },

    errorInicio: {
      on: { reintentar: "iniciando" },
    },

    contexto: {
      on: {
        empezarChat: "chat",
        empezarVoz: "voz",
      },
    },

    chat: {
      initial: "conversando",
      states: {
        conversando: {
          on: {
            enviar: { target: "enviando", guard: "puedeEnviar" },
          },
        },
        enviando: {
          invoke: {
            src: "turno",
            input: ({ context }) => ({
              intentoId: context.intento === null ? "" : context.intento.id,
              texto: context.borrador.trim(),
              modo: "chat",
              usuario: context.usuario,
            }),
            onDone: {
              target: "conversando",
              actions: assign(({ context, event }) => ({
                mensajes: [...context.mensajes, ...event.output.mensajes],
                emocion: event.output.emocion,
                listo: event.output.listo,
                borrador: "",
                errorTurno: "",
              })),
            },
            onError: {
              target: "conversando",
              actions: assign(({ event }) => ({
                errorTurno: mensajeDeError(esErrorSimulador(event.error) ? event.error : undefined),
              })),
            },
          },
        },
      },
      on: {
        escribir: { actions: assign(({ event }) => ({ borrador: event.texto })) },
        pedirPista: {
          guard: "hayPista",
          actions: assign({ pistasMostradas: ({ context }) => context.pistasMostradas + 1 }),
        },
        cerrarAviso: { actions: assign({ aviso: "", errorTurno: "" }) },
        cambiarAVoz: "voz",
        terminar: {
          target: "finalizando",
          guard: "puedeTerminar",
          actions: assign({ faseAnterior: "chat" }),
        },
      },
    },

    voz: {
      initial: "conversando",
      invoke: [
        { src: "reloj", id: "reloj" },
        {
          src: "voz",
          id: "voz",
          input: ({ context }) => ({
            refId: context.caso === null ? context.casoId : context.caso.id,
            usuario: context.usuario,
            guion: context.caso === null ? [] : context.caso.pistas,
          }),
        },
      ],
      states: {
        conversando: {
          on: {
            turnoVozConfirmado: {
              target: "enviando",
              guard: "puedeConfirmarVoz",
              actions: assign(({ context }) => ({
                parcial: unir(context.textoRetenido, context.parcial),
                textoRetenido: "",
              })),
            },
          },
        },
        enviando: {
          invoke: {
            src: "turno",
            input: ({ context }) => ({
              intentoId: context.intento === null ? "" : context.intento.id,
              texto: context.parcial.trim(),
              modo: "voz",
              usuario: context.usuario,
            }),
            onDone: {
              target: "conversando",
              actions: [
                assign(({ context, event }) => ({
                  mensajes: [...context.mensajes, ...event.output.mensajes],
                  emocion: event.output.emocion,
                  listo: event.output.listo,
                  parcial: "",
                  textoRetenido: "",
                  vozEstado: "lista",
                  errorTurno: "",
                })),
                sendTo("voz", ({ event }) => ({
                  type: "decir",
                  urls: audioDe(event.output.mensajes),
                })),
              ],
            },
            onError: {
              target: "conversando",
              actions: assign(({ event }) => ({
                errorTurno: mensajeDeError(esErrorSimulador(event.error) ? event.error : undefined),
                vozEstado: "lista",
              })),
            },
          },
        },
      },
      on: {
        tic: {
          guard: ({ context }) => !context.listo,
          actions: assign({ segundosLlamada: ({ context }) => context.segundosLlamada + 1 }),
        },
        alternarEscucha: [
          {
            guard: ({ context }) => context.vozEstado === "escuchando",
            actions: [assign({ vozEstado: "procesando" }), sendTo("voz", { type: "detener" })],
          },
          {
            guard: ({ context }) => context.vozEstado === "lista" && !context.listo,
            actions: [
              assign({ vozEstado: "escuchando", parcial: "", micApagado: false }),
              sendTo("voz", { type: "empezar" }),
            ],
          },
        ],
        alternarMic: [
          {
            guard: ({ context }) =>
              !context.micApagado &&
              context.vozEstado === "escuchando" &&
              context.parcial.trim().length > 0,
            actions: [
              assign(({ context }) => ({
                micApagado: true,
                vozEstado: "lista",
                textoRetenido: unir(context.textoRetenido, context.parcial),
                parcial: "",
              })),
              sendTo("voz", { type: "pausar" }),
            ],
          },
          {
            guard: ({ context }) => !context.micApagado,
            actions: [
              assign({ micApagado: true, vozEstado: "lista", parcial: "" }),
              sendTo("voz", { type: "pausar" }),
            ],
          },
          {
            actions: assign({ micApagado: false }),
          },
        ],
        alternarAltavoz: [
          {
            guard: ({ context }) => !context.altavozSilenciado,
            actions: [
              assign({ altavozSilenciado: true }),
              sendTo("voz", { type: "silenciar", silenciado: true }),
            ],
          },
          {
            actions: [
              assign({ altavozSilenciado: false }),
              sendTo("voz", { type: "silenciar", silenciado: false }),
            ],
          },
        ],
        parcialVoz: { actions: assign(({ event }) => ({ parcial: event.texto })) },
        nivelVoz: { actions: assign(({ event }) => ({ nivelMic: event.nivel })) },
        finalVoz: {
          actions: [
            assign(({ event }) => ({ parcial: event.texto })),
            raise({ type: "turnoVozConfirmado" }),
          ],
        },
        hablandoIa: { actions: assign(({ event }) => ({ hablandoIa: event.hablando })) },
        falloVoz: {
          target: "chat",
          actions: assign(({ context, event }) => ({
            aviso: VOZ_MOTIVO_TEXTO[event.motivo],
            borrador: unir(context.textoRetenido, context.parcial),
            vozEstado: "lista",
            parcial: "",
            textoRetenido: "",
            nivelMic: 0,
          })),
        },
        pedirPista: {
          guard: "hayPista",
          actions: assign({ pistasMostradas: ({ context }) => context.pistasMostradas + 1 }),
        },
        cerrarAviso: { actions: assign({ aviso: "", errorTurno: "" }) },
        cambiarAChat: {
          target: "chat",
          actions: [
            assign({ vozEstado: "lista", parcial: "", nivelMic: 0 }),
            sendTo("voz", { type: "cancelar" }),
          ],
        },
        terminar: {
          target: "finalizando",
          guard: "puedeTerminar",
          actions: assign({ faseAnterior: "voz" }),
        },
      },
    },

    finalizando: {
      invoke: {
        src: "terminar",
        input: ({ context }) => ({
          intentoId: context.intento === null ? "" : context.intento.id,
          usuario: context.usuario,
        }),
        onDone: {
          target: "devolucion",
          actions: assign(({ event }) => ({
            intento: event.output.intento,
            evaluacion: event.output.evaluacion,
            banderas: event.output.banderas,
            resultadoServidor: event.output.resultadoServidor,
            errorTurno: "",
          })),
        },
        onError: {
          actions: [assign({ errorTurno: ERROR_DE_CIERRE }), raise({ type: "falloDeCierre" })],
        },
      },
      on: {
        falloDeCierre: [
          { guard: ({ context }) => context.faseAnterior === "voz", target: "voz" },
          { target: "chat" },
        ],
      },
    },

    devolucion: { type: "final" },
  },
});
