# Conventions

## TypeScript

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and
  `verbatimModuleSyntax` are on.
- No `any`, no non-null assertions and no type assertions (`as`). Anti-slop and TypeScript lint rules
  reject them. Parse unknown data with Effect Schema; construct domain values with constructors.
- Import types with `import type`. Import local files with their `.ts` / `.tsx` extension; Bun, Vite
  and `allowImportingTsExtensions` all support it.
- Package dependencies use exact versions.

## Effect

- Everything fallible returns an `Effect` with a typed error. Do not throw across package
  boundaries.
- Define errors as tagged errors:

  ```ts
  export class InvoiceNotFound extends Schema.TaggedError<InvoiceNotFound>()(
    "InvoiceNotFound",
    { id: Schema.String },
    { httpApiStatus: 404 },
  ) {}
  ```

- Parse external input in one place at the boundary with `Schema.decodeUnknownEffect`.
  Inside the domain, trust the type.
- Use `Layer` for dependencies and `Effect.provide` at the edge (Bun server, Worker, test).
- Prefer `Effect.gen` for sequential logic and combinators for transformation. Keep the happy path
  readable.
- Do not use `Effect.runPromise` inside application code. Run the program at the runtime edge
  (`dev.ts`, tests) or let Alchemy own it.

## React

### Banned

- `useState`
- `useEffect`
- `useLayoutEffect`
- copying server data into component state
- manual `isLoading` / `error` flags

### Use instead

- **Effect Atom** for async, derived, shared and server-backed state.
- **XState** for flows with named states, guards, delays or actors.
- `useAtomValue` / `useAtomSuspense` to read atoms.
- `useMachine` to read machine snapshots.

Example atom:

```ts
const requestHello = Effect.gen(function* () {
  const response = yield* Effect.tryPromise({
    try: () => fetch("/api/hello"),
    catch: (cause) => new Error("Could not reach the API.", { cause }),
  });
  const payload = yield* Effect.tryPromise(() => response.json());
  return yield* Schema.decodeUnknownEffect(Hello)(payload);
});

export const helloAtom = Atom.make(requestHello).pipe(Atom.withLabel("hello"));
```

Example machine:

```ts
const counterSetup = setup<CounterContext, CounterEvent>({});

export const counterMachine = counterSetup.createMachine({
  id: "counter",
  initial: "active",
  context: { count: 0 },
  states: {
    active: {
      on: {
        increment: { actions: assign({ count: ({ context }) => context.count + 1 }) },
      },
    },
  },
});
```

For a form, model fields and validation inside one machine (or one atom), not one `useState` per
field.

## UI

- Components live in `packages/ui/src/components/ui`.
- The design system is shadcn/ui with the `ui-sdk` base (`@ui-sdk/react`), Tailwind CSS v4 and the
  `cn` package.
- Add components through the CLI so aliases and dependencies stay correct:

  ```bash
  bunx shadcn@4.24.1 add dialog -c packages/ui
  ```

- Re-export public components from `packages/ui/src/index.ts`.
- App-specific composition belongs in `apps/web/src/components` or `apps/web/src/app`.
- Tailwind scans `packages/ui/src` and `apps/web/src`; see `packages/ui/src/styles/globals.css`.

## HTTP API

- Declare the contract once in `packages/domain` with `HttpApi`, `HttpApiGroup` and
  `HttpApiEndpoint`.
- Route strings come from `packages/domain/src/routes.ts`. Import `apiRoutes` instead of retyping
  `/api/...` in the web app or tests.
- Keep handler bodies thin: validate, call domain logic, return a schema value.
- Use `httpApiStatus` on tagged errors to map them to status codes.
- Add a test at the handler boundary. `createWebHandler()` gives you a normal `Request`/`Response`
  seam without a network server.
- CORS is configured once in `apps/api/src/app.ts`. Do not add per-route header hacks.

## Monorepo boundaries

- `apps/*` → `packages/*` is allowed.
- `packages/*` → `apps/*` is forbidden, except `packages/infra`, which imports runtime entrypoints
  and Vite roots by design.
- `packages/domain` and `packages/utils` must stay runtime-agnostic (no DOM, no Bun, no Node
  imports).
- `packages/ui` may use React and DOM, but no API or infrastructure imports.

## Tests

- Vitest is the test runner.
- Test behavior at the narrowest seam: schemas in `packages/domain`, pure helpers in
  `packages/utils`, handlers through `createWebHandler()` in `apps/api`.
- Do not mock modules. Use real dependencies and real seams (layers, handlers, in-memory stores).
- A test must fail when the behavior regresses. Snapshot-only tests are not acceptance evidence for
  logic.

## Lint and formatting

- `bun run lint` runs Oxlint with `--type-aware` and the vendored anti-slop plugin.
- `bun run fmt` / `bun run fmt:check` run Oxfmt.
- Do not suppress a rule to get a commit through. Fix the code or change the policy in
  `oxlint.config.ts` with a reason.
