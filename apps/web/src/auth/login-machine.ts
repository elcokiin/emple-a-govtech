import type { RolUsuario, UsuarioAutenticado } from "@govtech/domain/auth";
import { avisoError } from "@govtech/ui";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { assign, fromCallback, fromPromise, setup } from "xstate";
import { iniciarSesionConCorreo } from "./atoms.ts";

export type CampoLogin = "correo" | "contrasena";

export interface DemoPendiente {
  readonly rol: RolUsuario;
  readonly correo: string;
  readonly contrasena: string;
}

export interface TiemposDemo {
  readonly correoMs: number;
  readonly pausaEntreCamposMs: number;
  readonly contrasenaMs: number;
  readonly pausaAntesClicMs: number;
  readonly clicMs: number;
}

export const TIEMPOS_DEMO_POR_DEFECTO: TiemposDemo = {
  correoMs: 260,
  pausaEntreCamposMs: 70,
  contrasenaMs: 240,
  pausaAntesClicMs: 70,
  clicMs: 160,
};

export interface LoginContext {
  readonly correo: string;
  readonly contrasena: string;
  readonly error: string | null;
  readonly demoActiva: DemoPendiente | null;
  readonly tiemposDemo: TiemposDemo;
  readonly alAutenticar: () => void;
}

export type LoginEvent =
  | { readonly type: "campo"; readonly campo: CampoLogin; readonly valor: string }
  | { readonly type: "entrarDemo"; readonly correo: string; readonly contrasena: string }
  | {
      readonly type: "autocompletarDemo";
      readonly rol: RolUsuario;
      readonly correo: string;
      readonly contrasena: string;
    }
  | { readonly type: "progresoDemo"; readonly campo: CampoLogin; readonly valor: string }
  | { readonly type: "campoDemoCompleto" }
  | { readonly type: "enviar" };

export interface LoginInput {
  readonly alAutenticar: () => void;
  readonly tiemposDemo?: TiemposDemo;
}

export interface AutenticarInput {
  readonly correo: string;
  readonly contrasena: string;
}

interface EscribirCampoInput {
  readonly campo: CampoLogin;
  readonly texto: string;
  readonly duracionMs: number;
}

const leerMensajeError = Schema.decodeUnknownOption(
  Schema.Struct({ message: Schema.NonEmptyString }),
);

export const validarLogin = (
  contexto: Pick<LoginContext, "correo" | "contrasena">,
): string | null => {
  const correo = contexto.correo.trim();
  if (correo === "" || !correo.includes("@")) {
    return "Escribe un correo electrónico válido.";
  }
  if (contexto.contrasena.length < 8) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }
  return null;
};

const autenticarActor = fromPromise<UsuarioAutenticado, AutenticarInput>(async ({ input }) =>
  iniciarSesionConCorreo({
    correo: input.correo,
    contrasena: input.contrasena,
  }),
);

/**
 * Emits progressive substrings of a demo credential with an ease-out curve so each field fills
 * smoothly instead of snapping in a single frame.
 */
const escribirCampoActor = fromCallback<LoginEvent, EscribirCampoInput>(({ input, sendBack }) => {
  const total = input.texto.length;
  if (total === 0 || input.duracionMs <= 0) {
    sendBack({ type: "progresoDemo", campo: input.campo, valor: input.texto });
    sendBack({ type: "campoDemoCompleto" });
    return () => {};
  }

  let cancelado = false;
  let idTimer: ReturnType<typeof setTimeout> | null = null;
  let idFrame: number | null = null;
  let ultimoIndice = 0;
  const inicio = performance.now();

  const programar = (paso: () => void) => {
    const raf = globalThis.requestAnimationFrame;
    if (raf !== undefined) {
      idFrame = raf(paso);
      return;
    }
    idTimer = setTimeout(paso, 16);
  };

  const avanzar = () => {
    if (cancelado) return;
    const transcurrido = performance.now() - inicio;
    const t = Math.min(1, transcurrido / input.duracionMs);
    const curva = 1 - (1 - t) * (1 - t);
    const indice = Math.min(total, Math.max(1, Math.ceil(curva * total)));

    if (indice !== ultimoIndice) {
      ultimoIndice = indice;
      sendBack({
        type: "progresoDemo",
        campo: input.campo,
        valor: input.texto.slice(0, indice),
      });
    }

    if (t >= 1) {
      sendBack({ type: "campoDemoCompleto" });
      return;
    }

    programar(avanzar);
  };

  programar(avanzar);

  return () => {
    cancelado = true;
    if (idFrame !== null && globalThis.cancelAnimationFrame !== undefined) {
      globalThis.cancelAnimationFrame(idFrame);
    }
    if (idTimer !== null) {
      clearTimeout(idTimer);
    }
  };
});

const actores = {
  autenticar: autenticarActor,
  escribirCampo: escribirCampoActor,
};

type GuardasLogin = {
  readonly esValido: undefined;
};

type AccionesLogin = {
  readonly notificarAutenticado: undefined;
  readonly avisarError: undefined;
};

type DemorasLogin = "pausaEntreCampos" | "pausaAntesClic" | "clicDemo";

const loginSetup = setup<
  LoginContext,
  LoginEvent,
  typeof actores,
  {},
  AccionesLogin,
  GuardasLogin,
  DemorasLogin,
  string,
  LoginInput
>({
  actors: actores,
  guards: {
    esValido: ({ context }) => validarLogin(context) === null,
  },
  delays: {
    pausaEntreCampos: ({ context }) => context.tiemposDemo.pausaEntreCamposMs,
    pausaAntesClic: ({ context }) => context.tiemposDemo.pausaAntesClicMs,
    clicDemo: ({ context }) => context.tiemposDemo.clicMs,
  },
  actions: {
    notificarAutenticado: ({ context }) => {
      context.alAutenticar();
    },
    avisarError: ({ context }) => {
      if (context.error !== null) {
        avisoError("No pudimos continuar", { descripcion: context.error });
      }
    },
  },
});

export const loginMachine = loginSetup.createMachine({
  id: "login",
  initial: "editando",
  context: ({ input }) => ({
    correo: "",
    contrasena: "",
    error: null,
    demoActiva: null,
    tiemposDemo: input.tiemposDemo ?? TIEMPOS_DEMO_POR_DEFECTO,
    alAutenticar: input.alAutenticar,
  }),
  states: {
    editando: {
      on: {
        campo: {
          actions: assign(({ event }) => ({
            [event.campo]: event.valor,
            error: null,
          })),
        },
        entrarDemo: {
          target: "enviando",
          actions: assign(({ event }) => ({
            correo: event.correo,
            contrasena: event.contrasena,
            demoActiva: null,
            error: null,
          })),
        },
        autocompletarDemo: {
          target: "autocompletandoCorreo",
          actions: assign(({ event }) => ({
            correo: "",
            contrasena: "",
            error: null,
            demoActiva: {
              rol: event.rol,
              correo: event.correo,
              contrasena: event.contrasena,
            },
          })),
        },
        enviar: [
          {
            guard: "esValido",
            target: "enviando",
            actions: assign({ error: null, demoActiva: null }),
          },
          {
            actions: [
              assign(({ context }) => ({
                error: validarLogin(context),
              })),
              "avisarError",
            ],
          },
        ],
      },
    },
    autocompletandoCorreo: {
      invoke: {
        src: "escribirCampo",
        input: ({ context }) => ({
          campo: "correo",
          texto: context.demoActiva?.correo ?? "",
          duracionMs: context.tiemposDemo.correoMs,
        }),
      },
      on: {
        progresoDemo: {
          actions: assign(({ event }) => ({
            [event.campo]: event.valor,
          })),
        },
        campoDemoCompleto: {
          target: "pausaContrasena",
        },
      },
    },
    pausaContrasena: {
      after: {
        pausaEntreCampos: "autocompletandoContrasena",
      },
    },
    autocompletandoContrasena: {
      invoke: {
        src: "escribirCampo",
        input: ({ context }) => ({
          campo: "contrasena",
          texto: context.demoActiva?.contrasena ?? "",
          duracionMs: context.tiemposDemo.contrasenaMs,
        }),
      },
      on: {
        progresoDemo: {
          actions: assign(({ event }) => ({
            [event.campo]: event.valor,
          })),
        },
        campoDemoCompleto: {
          target: "pausaClic",
        },
      },
    },
    pausaClic: {
      after: {
        pausaAntesClic: "confirmandoDemo",
      },
    },
    confirmandoDemo: {
      after: {
        clicDemo: "enviando",
      },
    },
    enviando: {
      invoke: {
        src: "autenticar",
        input: ({ context }) => ({
          correo: context.correo,
          contrasena: context.contrasena,
        }),
        onDone: {
          target: "autenticado",
          actions: "notificarAutenticado",
        },
        onError: {
          target: "editando",
          actions: [
            assign(({ event }) => ({
              demoActiva: null,
              error: Option.match(leerMensajeError(event.error), {
                onNone: () => "No pudimos completar la autenticación.",
                onSome: (falla) => falla.message,
              }),
            })),
            "avisarError",
          ],
        },
      },
    },
    autenticado: {
      type: "final",
    },
  },
});
