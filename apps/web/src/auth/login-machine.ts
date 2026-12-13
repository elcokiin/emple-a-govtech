import type { UsuarioAutenticado } from "@govtech/domain/auth";
import { avisoError } from "@govtech/ui";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { assign, fromPromise, setup } from "xstate";
import { iniciarSesionConCorreo, registrarCuentaServidor } from "./atoms.ts";

export type ModoLogin = "entrar" | "registro";
export type CampoLogin = "nombre" | "correo" | "contrasena";

export interface LoginContext {
  readonly modo: ModoLogin;
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
  readonly error: string | null;
  readonly alAutenticar: () => void;
}

export type LoginEvent =
  | { readonly type: "campo"; readonly campo: CampoLogin; readonly valor: string }
  | { readonly type: "modo"; readonly modo: ModoLogin }
  | { readonly type: "entrarDemo"; readonly correo: string; readonly contrasena: string }
  | { readonly type: "enviar" };

export interface LoginInput {
  readonly alAutenticar: () => void;
}

export interface AutenticarInput {
  readonly modo: ModoLogin;
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
}

const leerMensajeError = Schema.decodeUnknownOption(
  Schema.Struct({ message: Schema.NonEmptyString }),
);

export const validarLogin = (
  contexto: Pick<LoginContext, "modo" | "nombre" | "correo" | "contrasena">,
): string | null => {
  if (contexto.modo === "registro" && contexto.nombre.trim().length < 2) {
    return "Escribe tu nombre completo.";
  }
  const correo = contexto.correo.trim();
  if (correo === "" || !correo.includes("@")) {
    return "Escribe un correo electrónico válido.";
  }
  if (contexto.contrasena.length < 8) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }
  return null;
};

const autenticarActor = fromPromise<UsuarioAutenticado, AutenticarInput>(async ({ input }) => {
  if (input.modo === "registro") {
    return registrarCuentaServidor({
      nombre: input.nombre,
      correo: input.correo,
      contrasena: input.contrasena,
    });
  }
  return iniciarSesionConCorreo({
    correo: input.correo,
    contrasena: input.contrasena,
  });
});

const actores = {
  autenticar: autenticarActor,
};

type GuardasLogin = {
  readonly esValido: undefined;
};

type AccionesLogin = {
  readonly notificarAutenticado: undefined;
  readonly avisarError: undefined;
};

const loginSetup = setup<
  LoginContext,
  LoginEvent,
  typeof actores,
  {},
  AccionesLogin,
  GuardasLogin,
  never,
  string,
  LoginInput
>({
  actors: actores,
  guards: {
    esValido: ({ context }) => validarLogin(context) === null,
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
    modo: "entrar",
    nombre: "",
    correo: "",
    contrasena: "",
    error: null,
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
        modo: {
          actions: assign(({ event }) => ({
            modo: event.modo,
            error: null,
          })),
        },
        entrarDemo: {
          target: "enviando",
          actions: assign(({ event }) => ({
            modo: "entrar",
            correo: event.correo,
            contrasena: event.contrasena,
            error: null,
          })),
        },
        enviar: [
          {
            guard: "esValido",
            target: "enviando",
            actions: assign({ error: null }),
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
    enviando: {
      invoke: {
        src: "autenticar",
        input: ({ context }) => ({
          modo: context.modo,
          nombre: context.nombre,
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
