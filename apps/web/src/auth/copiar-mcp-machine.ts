import { fromPromise, setup } from "xstate";

export const DURACION_COPIADO_MS = 1800;

export interface CopiarMcpContext {
  readonly enlace: string;
  readonly duracionMs: number;
  readonly copiar: (texto: string) => Promise<void>;
}

export type CopiarMcpEvent = { readonly type: "copiar" };

export interface CopiarMcpInput {
  readonly enlace: string;
  readonly duracionMs?: number;
  readonly copiar?: (texto: string) => Promise<void>;
}

interface EjecutarCopiaInput {
  readonly enlace: string;
  readonly copiar: (texto: string) => Promise<void>;
}

/**
 * Copies text using the Clipboard API when available and falls back to a temporary off-screen
 * textarea for older or restricted browser contexts.
 */
export async function copiarTextoPortapapeles(texto: string): Promise<void> {
  const portapapeles = globalThis.navigator?.clipboard;
  if (portapapeles !== undefined) {
    await portapapeles.writeText(texto);
    return;
  }

  const documento = globalThis.document;
  if (documento === undefined) return;

  const campo = documento.createElement("textarea");
  campo.value = texto;
  campo.setAttribute("readonly", "");
  campo.style.position = "fixed";
  campo.style.opacity = "0";
  documento.body.appendChild(campo);
  campo.select();
  documento.execCommand("copy");
  documento.body.removeChild(campo);
}

const ejecutarCopiaActor = fromPromise<void, EjecutarCopiaInput>(async ({ input }) => {
  await input.copiar(input.enlace);
});

const actores = {
  ejecutarCopia: ejecutarCopiaActor,
};

type AccionesCopiarMcp = {
  readonly recopiar: undefined;
};

type DemorasCopiarMcp = "restablecer";

const copiarMcpSetup = setup<
  CopiarMcpContext,
  CopiarMcpEvent,
  typeof actores,
  {},
  AccionesCopiarMcp,
  never,
  DemorasCopiarMcp,
  string,
  CopiarMcpInput
>({
  actors: actores,
  actions: {
    recopiar: ({ context }) => {
      void context.copiar(context.enlace).catch(() => {});
    },
  },
  delays: {
    restablecer: ({ context }) => context.duracionMs,
  },
});

/**
 * State machine for the MCP copy badges on the public landing page. Transitions smoothly to
 * `copiado` after writing the endpoint URL and automatically resets after `duracionMs`. Clicking
 * again while already copied re-copies and restarts the timer without flickering back to idle.
 */
export const copiarMcpMachine = copiarMcpSetup.createMachine({
  id: "copiar-mcp",
  initial: "inactivo",
  context: ({ input }) => ({
    enlace: input.enlace,
    duracionMs: input.duracionMs ?? DURACION_COPIADO_MS,
    copiar: input.copiar ?? copiarTextoPortapapeles,
  }),
  states: {
    inactivo: {
      on: {
        copiar: {
          target: "copiando",
        },
      },
    },
    copiando: {
      invoke: {
        src: "ejecutarCopia",
        input: ({ context }) => ({
          enlace: context.enlace,
          copiar: context.copiar,
        }),
        onDone: {
          target: "copiado",
        },
        onError: {
          target: "inactivo",
        },
      },
    },
    copiado: {
      after: {
        restablecer: "inactivo",
      },
      on: {
        copiar: {
          target: "copiado",
          reenter: true,
          actions: "recopiar",
        },
      },
    },
  },
});
