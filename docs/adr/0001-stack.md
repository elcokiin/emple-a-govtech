# ADR 0001: Monorepo stack

- Status: accepted
- Date: 2026-12-12

## Context

We need a starting point for government-facing products where:

- business rules and error states are explicit and testable;
- the browser never invents its own copy of the API contract;
- UI flows are not scattered across ad-hoc React state;
- deployment is typed and reproducible;
- coding agents can verify their own work with one command.

The reference points were [dmmulroy/overseer](https://github.com/dmmulroy/overseer) for the
Effect/Alchemy/Oxlint layout, and [UsefulSoftwareCo/executor](https://github.com/UsefulSoftwareCo/executor)
for package boundaries and agent-oriented documentation.

## Decision

Use a Bun workspace with `apps/*` and `packages/*`.

| Layer           | Choice                                       | Reason                                                                               |
| --------------- | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| Logic           | Effect 4.2.1                                 | Typed errors, dependency injection, resource safety, one model for server and client |
| Contract        | `effect/Schema` + `effect/http-api`          | One description drives validation, handlers and clients                              |
| Client state    | Effect Atom                                  | Async state is an Effect, not a hook lifecycle                                       |
| UI flows        | XState 5                                     | Explicit states and transitions; testable without React                              |
| UI              | React 19 + Tailwind 4 + shadcn/ui (`ui-sdk`) | Accessible primitives, owned source, agent-friendly composition                      |
| Build           | Vite 8                                       | Fast, framework-free, supported by Alchemy's Vite resource                           |
| Infra           | Alchemy 2 + Cloudflare                       | Infrastructure and runtime in one typed Effect program                               |
| Lint            | Oxlint 1.97 + anti-slop                      | Fast, type-aware, rejects low-evidence TypeScript                                    |
| Tests           | Vitest 5                                     | Same module graph as Vite, Effect-friendly                                           |
| Package manager | Bun 1.3                                      | Workspaces, test/runtime parity for the local API                                    |

## Consequences

Positive:

- Handlers, schemas and clients cannot drift silently.
- Errors are part of the type signature.
- React components are render functions; async lifecycle is centralized.
- The API runs on Bun locally and on Workers in production from the same layer.
- One `bun run check` proves types, lint, tests and build.

Negative:

- Effect has a learning curve and a large API surface. The starter keeps the examples small.
- Two prerelease dependencies (Alchemy v2, UI SDK) can break between releases. Versions are pinned
  exactly; upgrades are deliberate.
- No router, auth, database or i18n yet. Those are product decisions and should arrive as their own
  packages.

## Alternatives considered

- **Next.js + server actions.** Rejected as the default because it couples routing, data fetching and
  rendering before the domain is defined. It remains a valid choice for content-heavy public sites.
- **TanStack Query + Zustand.** Rejected because async state and flow state end up in two ad-hoc
  models. Effect Atom and XState cover both with stronger typing.
- **Vite+ task runner.** Overseer uses it. This starter uses plain Vite, Oxlint, Oxfmt and Bun
  scripts to reduce the number of moving beta parts. The layout still works if Vite+ is adopted later.
- **Radix shadcn base.** Rejected because the `ui-sdk` base is the current shadcn default direction
  and exposes behavior primitives that agents can compose.
