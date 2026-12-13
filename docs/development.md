# Development

## Prerequisites

- Bun 1.3 or newer (`bun --version`).
- Node 22.18 or newer for the CLIs that still expect Node (`node --version`).
- No cloud account is required for local development.

## First run

```bash
bun install
bun run dev
```

Open <http://localhost:3000> for the catalog: explore themes and protocols, the EHS console and the
review queue. The API must be running for the data to load. The component showcase lives at
<http://localhost:3000/muestra.html> and is not part of the production build.

Ports:

| Service    | Port | Override                         |
| ---------- | ---- | -------------------------------- |
| Web (Vite) | 3000 | `bun run dev:web -- --port 4000` |
| API (Bun)  | 3001 | `PORT=4001 bun run dev:api`      |

If you change the API port, update the Vite proxy in `apps/web/vite.config.ts`.

## Commands

```bash
bun run dev          # API + web, parallel
bun run dev:api      # API only, watch mode
bun run dev:web      # Vite only
bun run typecheck    # every workspace
bun run lint         # Oxlint + anti-slop
bun run fmt          # Oxfmt
bun run test         # every workspace
bun run build        # production web build
bun run check        # the full gate
```

Catalog commands:

```bash
bun run catalogo:cargar              # load the Manual V3 seed
bun run catalogo:verificar-lenguaje  # plain-language check
bun run catalogo:vencimientos        # daily permit expiry check
```

Run a single test file:

```bash
bun run --filter @govtech/api test -- test/app.test.ts
```

Run a single workspace command:

```bash
bun run --filter @govtech/web typecheck
```

## Recipe: add an endpoint

1. Add the schema in `packages/domain/src/hello.ts` or a new module.

   ```ts
   export class Greeting extends Schema.Class<Greeting>("Greeting")({
     name: Schema.String,
     message: Schema.String,
   }) {}
   ```

2. Add the endpoint in `packages/domain/src/api.ts`.

   ```ts
   const greet = HttpApiEndpoint.get("greet", "/greet", {
     success: Greeting,
     error: GreetingInvalid,
   });
   ```

   Group it with `.add(greet)` and re-export the schema.

3. Implement the handler in `apps/api/src/app.ts` with
   `HttpApiBuilder.group(...).handle("greet", ...)`.
4. Test it in `apps/api/test/` through `createWebHandler()`.
5. Consume it from the web through an Effect Atom that decodes the shared schema.

## Recipe: add an interaction flow

1. Create `apps/web/src/catalogo/<flow>-machine.ts`.
2. Type the context and events with `setup<Context, Event>({})`.
3. Use `createMachine` with named states, guards and `assign` actions.
4. Render it with `useMachine` and send events. Do not mirror machine state into React state.
5. Keep side effects as actors (`fromPromise`, `fromCallback`) so they stay testable.

## Recipe: add a UI component

```bash
bunx shadcn@4.24.1 add <component> -c packages/ui
```

Then export it from `packages/ui/src/index.ts`. If the component needs a new primitive, the CLI adds
the dependency to `packages/ui/package.json`.

## Recipe: add a package

```bash
mkdir -p packages/reporting/src
```

Create:

- `package.json` with `"private": true`, `"type": "module"`, exact dependency versions and an
  `exports` map.
- `tsconfig.json` extending `../../tsconfig.json`.
- `src/index.ts`.

No root workspace edit is needed for `packages/*`.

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
build are not enough to claim that UI behavior works.

## Troubleshooting

### `bun run lint` cannot parse the anti-slop plugin

The plugin is TypeScript loaded through Oxlint's JS plugin loader. Make sure `@oxlint/plugins` and
`oxlint` are the same exact version (currently `1.97.0`). They must move together on upgrade.

### Type-aware lint reports missing project information

Run `bun run typecheck` first. Oxlint's type-aware mode needs valid project references and a clean
TypeScript graph.

### Vite cannot resolve `@govtech/ui/globals.css`

Run `bun install` at the repository root. Workspace packages are linked by Bun; installing inside
`apps/web` alone is not supported.

### Vite says `Found another Vite dev process for this project`

Vite 8 writes a lock per project under `apps/web/node_modules/.vite/lock` and refuses to start while
another dev server for the same root is alive. A previous `bun run dev` that was killed without its
children (closed terminal, crashed agent run, `SIGKILL`) leaves its Vite process holding port 3000 and
the lock.

Stop the leftover process, then start again:

```bash
lsof -ti:3000          # PID of the old Vite
kill <PID>             # also kill its parent `bun run dev` if it is still listed
```

A lock whose process is gone is deleted automatically on the next start. Do not pass `--bypass-lock`:
two dev servers for the same project would then fight for port 3000 and for the HMR websocket.

### Port already in use

Change `PORT` for the API and the proxy target in `apps/web/vite.config.ts`. For the web port, use
`bun run dev:web -- --port 4000`.

### Alchemy command asks for credentials

That is expected for `infra:*`. Local development never deploys. See
[`infrastructure.md`](infrastructure.md).
