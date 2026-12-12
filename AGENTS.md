# Agent Instructions

This repository is a typed monorepo for web products. Read this file before changing code, then read
the document that matches the task.

## Start here

- [`docs/conventions.md`](docs/conventions.md) — engineering policy and non-negotiables.
- [`docs/architecture.md`](docs/architecture.md) — package boundaries and runtime flow.
- [`docs/development.md`](docs/development.md) — commands, recipes and troubleshooting.
- [`docs/infrastructure.md`](docs/infrastructure.md) — Alchemy, stages and deploys.
- [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md) — why these libraries and versions.

## Product context

We are building a trainer for public servants of Bogotá: they practice with AI-simulated citizens and
get private feedback. Product docs and all user-facing text are in Spanish.

- [`docs/producto/README.md`](docs/producto/README.md) — start here.
- [`docs/backlog/historias.md`](docs/backlog/historias.md) — stories `HU-01`–`HU-19` with acceptance criteria.
- [`docs/casos/README.md`](docs/casos/README.md) — cases `C01`–`C25`, edge cases `E01`–`E37`, synthetic
  users `U01`–`U26`. Edit `docs/casos/usuarios.json`, then run `python docs/casos/variantes.py` and
  `bun run fmt`.
- [`docs/producto/fuentes.md`](docs/producto/fuentes.md) — what is official and what is our proposal.
- [`docs/gobernanza.md`](docs/gobernanza.md) — who decides, sources of truth, open decisions.

### Working mode

Full guide: [`docs/trabajo-con-agentes.md`](docs/trabajo-con-agentes.md).

1. Work on one story per branch and pull request. Never push to `main`.
2. Read the story, its linked design doc and the code you will touch. Do not load all of `docs`.
3. Agree on the contract in `packages/domain` before working in parallel.
4. Stop and ask before changing scope, contract, privacy or dependencies, and before spending,
   publishing or deleting.
5. Report what you verified and what you did not.
6. **Status notes are mandatory.** Read [`docs/ESTADO.md`](docs/ESTADO.md) before starting. Before you
   finish or pause, update it in the same pull request: date, next steps, blockers and one line under
   "Novedades". Rules: [`docs/gobernanza.md`](docs/gobernanza.md#notas-de-estado).

Product rules:

1. Individual results are visible only to the public servant. No rankings, no performance evaluation.
2. Audio is never stored, and the microphone needs the citizen's permission.
3. The AI never invents procedures: it cites a source or says it found none.
4. A citizen's mood comes from the situation, never from their population group.
5. Violence, emergencies and death are fixed decision exercises, not AI role-play.
6. Urgent-help cards are fixed text and must open even if the AI fails.
7. Label anything that is not real as "datos de demostración".
8. This repository is public: never commit personal data or internal notes.

## Verify before declaring done

Run the narrowest command that proves the change, then the full gate:

```bash
bun run typecheck
bun run lint
bun run test
bun run build
# or everything:
bun run check
```

For runtime behavior, start `bun run dev` and exercise the endpoint or page. Tests and a successful
build are not enough to claim UI behavior works.

## Non-negotiables

1. **No React state or effect hooks.** `useState`, `useEffect` and `useLayoutEffect` are banned by
   lint. Use:
   - Effect Atom (`effect/reactivity/Atom` + `@effect/atom-react`) for async, derived or shared
     state.
   - XState (`xstate` + `@xstate/react`) for interaction flows, multi-step UI, and anything with
     transitions.
2. **No type assertions.** `as` is rejected by anti-slop and TypeScript rules. Parse at boundaries
   with Effect Schema; use constructors and refinements inside the domain.
3. **The contract lives in `packages/domain`.** Do not duplicate request or response shapes in the
   app or the client. Add a schema and an `HttpApiEndpoint`, then implement it.
4. **Errors are values.** Use typed Effect errors (`Schema.TaggedError` / `Data.TaggedError`) and
   handle them explicitly. Do not throw across package boundaries.
5. **Dependency direction is one-way.** Apps may import packages. Packages must not import apps,
   except `packages/infra`, which owns the runtime entrypoints by design.
6. **Exact versions.** Never introduce `^` or `~` ranges in `package.json`.
7. **UI components belong in `packages/ui`.** Use the shadcn CLI with the `ui-sdk` base; do not
   hand-roll replacements inside `apps/web`.

## Recipes

### Add an endpoint

1. Add or update a schema in `packages/domain/src/hello.ts` (or a new file).
2. Add the path in `packages/domain/src/routes.ts`, then declare the `HttpApiEndpoint` and group it
   in `packages/domain/src/api.ts`.
3. Implement the handler in `apps/api/src/app.ts` inside `HttpApiBuilder.group`.
4. Call it from the web through an Effect Atom. Decode the response with the shared schema.
5. Add an API test in `apps/api/test/` using `createWebHandler()`.

### Add an interaction flow

1. Create a machine under `apps/web/src/app/` with `setup<Context, Event>().createMachine(...)`.
2. Keep transitions and side effects in the machine; React renders snapshots.
3. Read it with `useMachine`. Do not mirror machine state into React state.

### Add a shadcn component

```bash
bunx shadcn@4.24.1 add <component> -c packages/ui
```

The shadcn config for the UI package is `packages/ui/components.json`. Re-export the component from
`packages/ui/src/index.ts` and import it through `@govtech/ui`.

### Add a package

Create `packages/<name>` with a `package.json` (`private`, `type: module`, exact versions), a
`tsconfig.json` extending the root, and an `exports` map. Add it to the root workspace only if it
lives outside `apps/*` or `packages/*`.

## Lint and the vendored anti-slop plugin

`tools/oxlint/anti-slop/` is a vendored copy of
[dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop), revision
`63dbb09f73438e550a6991dc6d778f979ffbf183` (2026-11-20). It is not an npm dependency.

- The configuration is based on `dmmulroy/overseer`'s Oxlint setup, not a byte-for-byte copy.
  Shared: every generic anti-slop rule overseer enables and the same TypeScript strictness rules.
  `no-record-type` was replaced by its current successor `no-unsafe-dictionary-type`.
- Local additions: the opt-in Effect rule group (this repo depends on Effect), the
  `no-restricted-imports` ban on React state/effect hooks, `react/jsx-*`,
  `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps` and `import/no-cycle`.
- Local omissions: `overseer/no-bypassed-e2e-evidence`, `overseer/require-option-for-optional-values`
  (the repo does not vendor that plugin) and `vite-plus/prefer-vite-plus-imports` (the repo does not
  use Vite+).
- Do not edit vendored files unless you explicitly intend to fork the rules. Put local additions in
  `oxlint.config.ts`.
- To update, re-copy `src/` from upstream, record the new revision here, then run `bun run lint` and
  fix or consciously revise every new diagnostic.

## Environment

- Bun 1.3+ is the package manager and local server runtime.
- Node 22.18+ is required by the CLIs (Alchemy, Vite, Vitest).
- Cloudflare credentials are only needed for `infra:*` commands. Local development works offline.
