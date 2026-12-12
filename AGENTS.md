# Agent Instructions

Typed monorepo for a web product. Read the document that matches the task before changing code.

- [`docs/conventions.md`](docs/conventions.md) — engineering policy: TypeScript, Effect, React, UI,
  HTTP API, monorepo boundaries, tests, lint and the vendored anti-slop plugin.
- [`docs/architecture.md`](docs/architecture.md) — package graph, request lifecycle, state model,
  runtime adapters.
- [`docs/development.md`](docs/development.md) — setup, commands, recipes, verification gate and
  troubleshooting.
- [`docs/infrastructure.md`](docs/infrastructure.md) — Alchemy, stages, credentials and bindings.
- [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md) — why this stack and which versions are pinned.

## Product context

Trainer for public servants of Bogotá: they practice with AI-simulated citizens and get private
feedback. Product documentation is in Spanish; every user-facing string is in Spanish.

- [`docs/producto/reglas.md`](docs/producto/reglas.md) — business rules. Read before changing
  product behavior, copy, prompts or data handling.
- [`docs/producto/README.md`](docs/producto/README.md) — product docs index.
- [`docs/backlog/historias.md`](docs/backlog/historias.md) — stories `HU-01`–`HU-19`.
- [`docs/casos/README.md`](docs/casos/README.md) — cases `C01`–`C25`, edge cases `E01`–`E37`,
  synthetic users `U01`–`U26`. Edit `docs/casos/usuarios.json`, then run
  `python docs/casos/variantes.py` and `bun run fmt`.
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

## Verify before declaring done

Run the narrowest command that proves the change, then the full gate, and exercise runtime behavior
in `bun run dev`. See [`docs/development.md#verify-before-declaring-done`](docs/development.md#verify-before-declaring-done).

## Environment

- Bun 1.3+ is the package manager and local server runtime.
- Node 22.18+ is required by the CLIs (Alchemy, Vite, Vitest).
- Cloudflare credentials are only needed for `infra:*` commands. Local development works offline.
