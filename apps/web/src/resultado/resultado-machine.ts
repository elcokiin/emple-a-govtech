import { assign, setup } from "xstate";
import { type CodigoEjemplo } from "./ejemplos.ts";

export interface SelectorContext {
  readonly codigo: CodigoEjemplo;
}

export type SelectorEvent = { readonly type: "elegir"; readonly codigo: CodigoEjemplo };

const selectorSetup = setup<SelectorContext, SelectorEvent>({});

/** Which demonstration judgment the result screen shows. */
export const selectorMachine = selectorSetup.createMachine({
  id: "resultadoSelector",
  initial: "activo",
  context: { codigo: "normal" },
  states: {
    activo: {
      on: {
        elegir: {
          actions: assign({ codigo: ({ event }) => event.codigo }),
        },
      },
    },
  },
});
