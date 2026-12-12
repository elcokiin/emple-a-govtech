import { assign, setup } from "xstate";

export interface CounterContext {
  readonly count: number;
}

export type CounterEvent =
  | { readonly type: "increment" }
  | { readonly type: "decrement" }
  | { readonly type: "reset" };

const counterSetup = setup<CounterContext, CounterEvent>({});

/** A tiny XState machine. Extend it with guards, nested states and actors as flows grow. */
export const counterMachine = counterSetup.createMachine({
  id: "counter",
  initial: "active",
  context: { count: 0 },
  states: {
    active: {
      on: {
        increment: {
          actions: assign({ count: ({ context }) => context.count + 1 }),
        },
        decrement: {
          actions: assign({ count: ({ context }) => Math.max(0, context.count - 1) }),
        },
        reset: {
          actions: assign({ count: 0 }),
        },
      },
    },
  },
});
