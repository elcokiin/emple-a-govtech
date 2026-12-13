import { CambioPreferencia, EstadoAviso, PreferenciaAvisos } from "@govtech/domain/avisos";
import { apiRoutes, catalogoRoutes } from "@govtech/domain/routes";
import { esTelefonoValido, joinUrl, normalizarTelefono } from "@govtech/utils";
import * as Schema from "effect/Schema";
import { assign, fromPromise, setup } from "xstate";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "";

async function respuestaJson(response: Response): Promise<unknown> {
  return response.json();
}

export interface AvisosContext {
  readonly telefono: string;
  readonly acepta: boolean;
  readonly mensaje: string | null;
}

export type AvisosEvent =
  | { readonly type: "cambiarTelefono"; readonly telefono: string }
  | { readonly type: "cambiarAcepta"; readonly acepta: boolean }
  | { readonly type: "guardar" }
  | { readonly type: "consultar" };

const guardar = fromPromise<
  PreferenciaAvisos,
  { readonly telefono: string; readonly acepta: boolean }
>(async ({ input }) => {
  const response = await fetch(joinUrl(apiBaseUrl, apiRoutes.avisosPreferencia), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(new CambioPreferencia({ telefono: input.telefono, acepta: input.acepta })),
  });

  if (!response.ok) {
    throw new Error(`La API respondió ${response.status}.`);
  }

  // Best-effort link to the signed-in server account so WhatsApp voice catharses associate with their user/entity.
  await fetch(joinUrl(apiBaseUrl, catalogoRoutes.miRutaTelefono), {
    method: "PUT",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ telefono: input.telefono }),
  }).catch(() => undefined);

  return Schema.decodeUnknownSync(PreferenciaAvisos)(await respuestaJson(response));
});

const consultar = fromPromise<
  { readonly acepta: boolean; readonly existe: boolean },
  { readonly telefono: string }
>(async ({ input }) => {
  const response = await fetch(joinUrl(apiBaseUrl, apiRoutes.avisosEstado(input.telefono)));

  if (response.status === 404) {
    return { acepta: false, existe: false };
  }
  if (!response.ok) {
    throw new Error(`La API respondió ${response.status}.`);
  }

  const estado = Schema.decodeUnknownSync(EstadoAviso)(await respuestaJson(response));
  return { acepta: estado.acepta, existe: true };
});

const avisosSetup = setup<
  AvisosContext,
  AvisosEvent,
  { readonly guardar: typeof guardar; readonly consultar: typeof consultar },
  {},
  { readonly avisarTelefonoInvalido: undefined },
  { readonly telefonoValido: undefined }
>({
  guards: {
    telefonoValido: ({ context }) => esTelefonoValido(normalizarTelefono(context.telefono)),
  },
  actions: {
    avisarTelefonoInvalido: assign({
      mensaje: "Escribe el número con el indicativo, por ejemplo +57 300 123 4567.",
    }),
  },
  actors: { guardar, consultar },
});

/** Opt-in and state lookup for WhatsApp reminders. React only renders the snapshot. */
export const avisosMachine = avisosSetup.createMachine({
  id: "avisos",
  initial: "editable",
  context: { telefono: "", acepta: false, mensaje: null },
  states: {
    editable: {
      on: {
        cambiarTelefono: {
          actions: assign({
            telefono: ({ event }) => event.telefono,
            mensaje: null,
          }),
        },
        cambiarAcepta: {
          actions: assign({ acepta: ({ event }) => event.acepta, mensaje: null }),
        },
        guardar: [
          { guard: "telefonoValido", target: "guardando" },
          { actions: "avisarTelefonoInvalido" },
        ],
        consultar: [
          { guard: "telefonoValido", target: "consultando" },
          { actions: "avisarTelefonoInvalido" },
        ],
      },
    },
    guardando: {
      invoke: {
        src: "guardar",
        input: ({ context }) => ({
          telefono: normalizarTelefono(context.telefono),
          acepta: context.acepta,
        }),
        onDone: {
          target: "editable",
          actions: assign({
            acepta: ({ event }) => event.output.acepta,
            mensaje: ({ event }) =>
              event.output.acepta ? "Avisos activados." : "Avisos desactivados.",
          }),
        },
        onError: {
          target: "editable",
          actions: assign({
            mensaje: "No pudimos guardar tu preferencia. Intenta de nuevo.",
          }),
        },
      },
    },
    consultando: {
      invoke: {
        src: "consultar",
        input: ({ context }) => ({ telefono: normalizarTelefono(context.telefono) }),
        onDone: {
          target: "editable",
          actions: assign({
            acepta: ({ event }) => event.output.acepta,
            mensaje: ({ event }) =>
              event.output.existe
                ? event.output.acepta
                  ? "Este número recibe avisos."
                  : "Este número pidió no recibir más avisos."
                : "Este número todavía no eligió.",
          }),
        },
        onError: {
          target: "editable",
          actions: assign({ mensaje: "No pudimos consultar el estado. Intenta de nuevo." }),
        },
      },
    },
  },
});
