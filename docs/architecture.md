# Architecture

## Goal

Keep the boundaries obvious: a contract package, a runtime-agnostic API, a React client that never
owns async state, and infrastructure declared next to the code it ships.

## Package graph

```text
apps/web
  ├─ packages/ui        (presentation)
  ├─ packages/domain    (schemas + HTTP API description)
  └─ packages/utils     (pure helpers)

apps/api
  ├─ packages/asistente (Azure Foundry model + MCP client via effect/ai)
  ├─ packages/whatsapp  (Kapso transport + signed webhook + opt-in store)
  ├─ packages/domain    (schemas + HTTP API description)
  └─ packages/utils     (pure helpers)

packages/whatsapp
  ├─ packages/asistente (channel-agnostic AI assistant)
  ├─ packages/domain
  └─ packages/utils

packages/asistente
  ├─ packages/domain
  └─ packages/utils

packages/catalogo       (content catalog: migrations, repositories, Postgres layers)
  └─ packages/domain

packages/infra
  ├─ apps/api           (Worker fetch handler)
  ├─ packages/asistente (Azure Foundry + MCP layers)
  ├─ packages/whatsapp  (KV opt-in store + Kapso layers)
  └─ apps/web           (Vite build)
```

`packages/domain` and `packages/utils` have no workspace dependencies. That keeps them importable
from any runtime, including a Worker bundle.

## Web entry points

The product is a single React app. The HTML file is only the Vite mount shell:

- `apps/web/index.html` → `src/main.tsx` → `CatalogoApp`, served at `/`.
- `apps/web/muestra.html` → `src/showcase/main.tsx`, the design-system showcase. Dev only.

The catalog navigates with URL search params (`Atom.searchParam`). A delegated click listener
(`apps/web/src/navegacion-cliente.ts`) pushes the new URL and notifies the atoms, so screens change
without reloading the document and the shell, the atom cache and the scroll position survive. It
needs no router.

## Request lifecycle

```text
browser
  │  GET /api/catalogo/ejes
  ▼
apps/web/src/catalogo/atoms.ts
  │  Effect Atom runs pedir(...)
  ▼
fetch (same origin in dev, VITE_API_URL in production)
  │
  ▼
apps/api/src/catalogo.ts
  │  HttpApiBuilder.group implements the CatalogoApi contract
  │  routes.ts owns the paths, domain schemas own the shapes
  │  Effect Schema encodes the response
  ▼
packages/domain/src/catalogo/api.ts
  │  endpoint + schema are the single source of truth
  ▼
apps/web decodes the payload with the same schema, then React renders AsyncResult
```

In development Vite proxies `/api` to `http://localhost:3001`. In production Alchemy injects
`VITE_API_URL` into the build, and the API adds CORS headers.

## State model

There are exactly two places where state can live:

| Kind                                  | Tool        | Where                                |
| ------------------------------------- | ----------- | ------------------------------------ |
| Async, derived, shared, server-backed | Effect Atom | `apps/web/src/catalogo/atoms.ts`     |
| Interactive flows with transitions    | XState      | `apps/web/src/catalogo/*-machine.ts` |

React components are render functions over atom values and machine snapshots. They do not own
request lifecycle, loading flags, retries, or multi-step transitions.

This is intentional. It makes the hard parts testable outside React: an atom is an Effect, and a
machine is a plain object. Both can be exercised without mounting a component.

## Runtime adapters

`apps/api/src/app.ts` exports `createApiLive(deps)`, which returns the router layer with its
dependencies, and two adapters:

- `createWebHandler` → `HttpRouter.toWebHandler` → Bun and the handler tests.
- `createApiFetch` → `HttpRouter.toHttpEffect` → Cloudflare Worker.

The content catalog has its own `CatalogoApi` (`packages/domain/src/catalogo/api.ts`), implemented in
`apps/api/src/catalogo.ts`. It needs a database, so the Worker does not serve it: `apps/api/src/servidor.ts`
merges `ApiLive` and `CatalogoApiLive` for Bun, with in-memory PGlite and the repository seed locally
or HorizonDB when `CATALOGO_DATABASE_URL` is set (ADR 0002).

The handlers, schemas, validation, CORS and logging are identical in both environments. The only
difference is how bytes reach the host.

## Infrastructure

`packages/infra/src/stack.ts` is the composition root:

- `Api` is a Cloudflare Worker running `ApiLive`.
- `Web` is `Cloudflare.Website.Vite`, which builds `apps/web` and uploads the result as static assets.
- The stack returns both URLs and injects the API URL into the web build.

See [`infrastructure.md`](infrastructure.md).

## Why not a framework?

The app stays framework-free at the boundaries:

- No meta-framework owns routing or data fetching.
- No generated API client to keep in sync; the Effect `HttpApi` description is the client contract.
- No global store; atoms are composed from Effects.

Add a router or an auth layer when the product needs it. The domain contract does not change.
