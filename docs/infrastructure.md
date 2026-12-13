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
