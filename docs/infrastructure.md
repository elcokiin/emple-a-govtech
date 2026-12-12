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
`createApiFetch()` (`HttpRouter.toHttpEffect`). Handlers, schemas and CORS are identical; only the
adapter differs.

```ts
export default class ApiWorker extends Cloudflare.Worker<ApiWorker>()(
  "Api",
  { main: import.meta.url },
  Effect.gen(function* () {
    const clickHouse = yield* clickHouseConfig;
    return { fetch: createApiFetch(clickHouse) };
  }),
) {}
```

`main: import.meta.url` tells Alchemy which module to bundle. The bundle contains the Effect HTTP
handlers, the domain schemas and the platform layers. No `wrangler.jsonc` is required.

Any `effect/Config` yielded inside the Worker construction effect (`CLICKHOUSE_URL`,
`CLICKHOUSE_DATABASE`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`) is read from Infisical for the
active stage at deploy time and bound to the Worker as a `secret_text` binding.

## Secrets with Infisical and ClickHouse

`packages/infra/src/stack.ts` configures `@alchemy.run/infisical` as the stack secret provider for
project `emple-a-govtech` (override with `INFISICAL_PROJECT` if using a project UUID or custom
slug):

| Alchemy stage           | Infisical environment | ClickHouse database |
| ----------------------- | --------------------- | ------------------- |
| `prod`                  | `prod`                | `govtech_prod`      |
| `staging`               | `staging`             | `govtech_staging`   |
| `dev`, `pr-*`, personal | `dev`                 | `govtech_dev`       |

One shared ClickHouse Cloud service hosts all environments, isolated by database name so every
participant shares the same schema and demo datasets without provisioning separate clusters.

### Team onboarding (local dev and deploys)

1. **Local dev with shared ClickHouse:**

   ```bash
   infisical login
   infisical init        # select project emple-a-govtech
   infisical run --env=dev -- bun run dev
   ```

   Local `bun run dev` still works offline without Infisical or ClickHouse credentials.

2. **Bootstrap database and tables (idempotent):**

   ```bash
   infisical run --env=dev -- bun run db:bootstrap
   infisical run --env=prod -- bun run db:bootstrap
   ```

   This creates `CLICKHOUSE_DATABASE` if missing and applies `sql/*.sql`.

3. **Alchemy deploys with Infisical:**

   ```bash
   bunx alchemy profile edit --add Infisical
   bun run infra:plan -- --stage dev
   bun run infra:deploy -- --stage dev
   ```

   In CI, set `INFISICAL_TOKEN` or `INFISICAL_IDENTITY_ID` (OIDC). Shell environment variables still
   override Infisical values when set explicitly.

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
