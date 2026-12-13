# Infrastructure

## What the stack owns

`packages/infra` declares one Alchemy stack with two resources:

| Resource | Kind                      | Source                             |
| -------- | ------------------------- | ---------------------------------- |
| `Api`    | Cloudflare Worker         | `packages/infra/src/api-worker.ts` |
| `Web`    | `Cloudflare.Website.Vite` | `apps/web`                         |

The stack returns `apiUrl` and `webUrl`. Alchemy injects `apiUrl` into the Vite build as
`VITE_API_URL`, which is the only environment variable the browser needs.

```ts
const api = yield * ApiWorker;

const web =
  yield *
  Cloudflare.Website.Vite("Web", {
    rootDir: path.resolve(import.meta.dirname, "../../../apps/web"),
    env: { VITE_API_URL: api.url.as<string>() },
    assets: { notFoundHandling: "single-page-application" },
  });
```

## The Worker runtime

`packages/infra/src/api-worker.ts` wraps the same `ApiLive` layer that the Bun dev server serves.
The Bun adapter uses `createWebHandler()` (`HttpRouter.toWebHandler`); the Worker adapter uses
`ApiFetch` (`HttpRouter.toHttpEffect`). Handlers, schemas and CORS are identical; only the adapter
differs.

```ts
export default class ApiWorker extends Cloudflare.Worker<ApiWorker>()(
  "Api",
  { main: import.meta.url },
  Effect.succeed({ fetch: ApiFetch }),
) {}
```

`main: import.meta.url` tells Alchemy which module to bundle. The bundle contains the Effect HTTP
handlers, the domain schemas and the platform layers. No `wrangler.jsonc` is required.

## Stages

Stages isolate state and physical names:

```bash
bun run infra:deploy -- --stage dev
bun run infra:deploy -- --stage pr-42
bun run infra:destroy -- --stage pr-42
```

Use one stage per developer or preview environment. Production is the stage you protect in CI.

## Credentials

Alchemy reads Cloudflare credentials from its profile or the environment:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=...
```

Do not commit credentials. `.env` and `.env.*` are ignored; start from `.env.example` if you prefer a
file. Provider-specific setup is documented at <https://alchemy.run/cloudflare/setup>.

## Commands

| Command                               | Effect                                       |
| ------------------------------------- | -------------------------------------------- |
| `bun run infra:plan`                  | Compute and display the plan, change nothing |
| `bun run infra:deploy`                | Apply the plan                               |
| `bun run infra:destroy`               | Delete every resource in the stage           |
| `bun run --filter @govtech/infra dev` | Alchemy dev mode (local Worker emulation)    |

`infra:dev` is optional. The normal local loop uses `bun run dev`, which is faster and offline. Use
Alchemy dev when you need to exercise bindings or Worker-specific behavior.

## Adding a binding

1. Declare the resource inside the stack, for example `const bucket = yield* Cloudflare.R2.Bucket("Assets")`.
2. Pass it to the Worker through `env`, for example `env: { BUCKET: bucket }`.
3. Extend the Worker's construction effect so the binding exists at plan time and at runtime.
4. Return any new output from the stack.
5. Run `bun run infra:plan` before `infra:deploy`.

Bindings belong in `packages/infra`, not in the API package. The API stays runtime-agnostic; the
adapter supplies capabilities.

## State

Alchemy stores stack state in the configured state store (Cloudflare state by default). Do not edit
state by hand. Use `alchemy state` and `alchemy drift` to inspect or repair. See
<https://alchemy.run/state-store>.

This stack uses a named store, `Cloudflare.state({ workerName: "govtech-state" })`, instead of the
account-wide `alchemy-state-store`. The store format is versioned: an Alchemy upgrade that migrates
it can lock out older CLIs still reading it. Keeping our own store means an upgrade here never
affects other projects on the same account, and their upgrades never block our deploys.

If the CLI reports that the state store schema is out of date, bootstrap it from the profile that
owns it before deploying:

```bash
bunx alchemy state bootstrap --backend cloudflare --profile <profile>
```

## Cost and cleanup

Preview stages create real resources. Destroy them when a branch closes:

```bash
bun run infra:destroy -- --stage pr-42
```

`bun run infra:destroy` without a stage targets the default stage. Read the plan before confirming a
destroy.

## Azure resources of the catalog

The content catalog uses Azure (ADR 0002). `packages/infra/azure/main.bicep` creates the resource
group `rg-cuidadores-dev` in East US and a private Storage Account with two containers, `material`
and `evidencias`. Nothing is public: the API hands out signed URLs that expire in 15 minutes. CORS
allows browser uploads from `localhost:3000`; add the web domain to `origenesPermitidos` before
publishing it.

```bash
bun run infra:azure:plan     # what-if: shows the changes, creates nothing
bun run infra:azure:deploy   # applies them
```

Put the connection string in the root `.env` as `CATALOGO_STORAGE_CONNECTION_STRING` (see
`.env.example`). `bun run dev` loads that file. The database is the existing HorizonDB cluster and is
not part of this template. Delete everything with `az group delete -n rg-cuidadores-dev`.

### Connecting to HorizonDB

The cluster is `database` (resource group `AIFoundryHack`). Its read-write endpoint is
`database.rw.bb2e8deadf35.eastus.horizondb.azure.com:5432`, database `postgres`, TLS required.
Everyone shares one application user, `catalogo_app`. Never share or commit the administrator
password.

**Each person, once:**

1. Get your public IP at <https://api.ipify.org>. Do not use the address your computer shows: a
   private one (`10.x`, `192.168.x`) does not work.
2. In the Azure portal, open the cluster, then **Networking → Public access**, add a firewall rule
   with that IP as start and end, and save. Repeat it when you change networks. Do not open the whole
   internet (`0.0.0.0`–`255.255.255.255`).
3. Ask a teammate for the `CATALOGO_DATABASE_URL` and `CATALOGO_CLAVE_CIFRADO` lines over a
   private channel and add them to the root `.env`.
4. Test it from the repository root:

   ```bash
   bun --env-file=.env packages/catalogo/scripts/probar-horizon.ts probar
   ```

   `Connection timed out` means your IP is not in the firewall; `password authentication failed`
   means the connection line is wrong.

**Creating the application user** (already done; only for a new cluster): add
`HORIZON_ADMIN_URL=postgresql://ADMIN:PASSWORD@HOST:5432/postgres` to `.env`, URL-encoding symbols in
the password, run the same command without `probar`, then delete that line. The script never prints
passwords and does not change an existing user.

**Using it from the app:** the catalog tables and the Manual content were loaded on 2026-12-13. With
`CATALOGO_DATABASE_URL` in `.env`, `bun run dev` and `bun run catalogo:cargar` use HorizonDB.
`CATALOGO_CLAVE_CIFRADO` (see `.env.example`) must be the same key for the whole team. Empty
`CATALOGO_DATABASE_URL` to go back to the local database. With HorizonDB:

- On start, the API also creates the login tables there and the test accounts shown on the login
  screen, whose passwords are public. Use demo data only.
- Migrations `5_sesiones` and `6_ruta_cuentame` (#20 and #22) already ran there. Never edit a
  migration that ran; a new one starts at number 7, or HorizonDB silently skips it.

**Demo data:** `bun --env-file=.env packages/catalogo/scripts/cargar-demo.ts` loads the demo
sessions, learning route and Cuéntame entries for the demo `servidor` account. It was run on
2026-12-13, does nothing if there are sessions already, and everyone connected sees the data. Session
dates are relative to the day it ran. Simulator practices are kept in memory, not in the database.
