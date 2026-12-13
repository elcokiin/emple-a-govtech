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
  ├─ azure/*.bicep       (Bicep IaC: Identity, ACR, Key Vault, Storage, SWA, ACA + Job)
  └─ src/secretos-azure.ts (Azure CLI Key Vault loader for local dev)
```

`packages/domain` and `packages/utils` have no workspace dependencies, keeping the contract clean
and portable across server, web and CLI entry points.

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

In development Vite proxies `/api` to `http://localhost:3001`. In Azure, Static Web Apps (Standard)
links `/api/*` directly to Azure Container Apps on the **same origin** so `VITE_API_URL` stays empty
and Better Auth cookies remain first-party.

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

`apps/api/src/app.ts` exports `createApiLive(deps)` and `createWebHandler(deps)` (using
`HttpRouter.toWebHandler`), which run on Bun in both local development (`apps/api/src/dev.ts`),
production containers (`apps/api/src/produccion.ts` in Azure Container Apps) and handler tests.

`apps/api/src/servidor.ts` composes the full HTTP server: `ApiLive` (with PostgreSQL-backed
`CatarsisStore` and `AvisosStore`), `AuthApiLive` (Better Auth), `CatalogoApiLive`,
`SimuladorApiLive`, and the catalog MCP endpoint (`/mcp`). Locally it uses in-memory PGlite when
`CATALOGO_DATABASE_URL` is unset; in Azure it requires HorizonDB (ADR 0002).

## Infrastructure

`packages/infra/azure/main.bicep` is the infrastructure composition root:

- `Api` is an Azure Container App running the Bun OCI image built from the root `Dockerfile`.
- `Web` is an Azure Static Web App (Standard) serving `apps/web/dist` with `/api/*` linked to `Api`.
- `Secretos` is an Azure Key Vault (RBAC) bound to the Container App via a user-assigned Managed Identity.
- `Almacenamiento` is a private Azure Storage Account (`material` and `evidencias`) with short-lived SAS URLs.

See [`infrastructure.md`](infrastructure.md).

## Why not a framework?

The app stays framework-free at the boundaries:

- No meta-framework owns routing or data fetching.
- No generated API client to keep in sync; the Effect `HttpApi` description is the client contract.
- No global store; atoms are composed from Effects.

Add a router or an auth layer when the product needs it. The domain contract does not change.
