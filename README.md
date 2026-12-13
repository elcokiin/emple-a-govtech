# Entrenador de Cuidadores

**Practicar hoy la conversación difícil de mañana.** Propuesta para el Reto 04 del GovTech Hackathon 2026: Cuidadores de la Confianza, de la Alcaldía de Bogotá.

Quien atiende a la ciudadanía practica dos minutos con una persona simulada por IA y recibe feedback que nadie más ve. La Alcaldía ve totales, sin nombres. La primera persona simulada es **doña Gloria**: le rechazaron un trámite y nadie le explicó por qué. El reto es [explicarle bien un "no"](docs/producto/el-no-bien-explicado.md).

> **Estado:** propuesta, historias y casos listos; el producto todavía no está construido. Hoy la aplicación es un ejemplo técnico. Lo último está en [docs/ESTADO.md](docs/ESTADO.md).
>
> Es un proyecto de equipo, no una página oficial de la Alcaldía.

## Por dónde empezar

| Si quieres                          | Lee                                                          |
| ----------------------------------- | ------------------------------------------------------------ |
| Saber dónde vamos y qué sigue       | [Estado y novedades](docs/ESTADO.md)                         |
| Entender la solución                | [Propuesta](docs/producto/propuesta.md)                      |
| Construir algo                      | [Historias de usuario](docs/backlog/historias.md)            |
| Ver los casos y personas simuladas  | [Casos](docs/casos/README.md)                                |
| Saber quién decide y qué reglas hay | [Gobernanza](docs/gobernanza.md)                             |
| Comprobar de dónde sale un dato     | [Fuentes](docs/producto/fuentes.md)                          |
| Trabajar con agentes de IA          | [Guía](docs/trabajo-con-agentes.md) y [AGENTS.md](AGENTS.md) |

## Gobernanza en breve

1. **Deciden las personas.** Los agentes de IA proponen y ejecutan; no deciden ni aprueban.
2. **Nada directo a `main`.** Una historia, una rama, un pull request, y `bun run check` debe pasar.
3. **Nota de estado obligatoria.** Se lee [ESTADO.md](docs/ESTADO.md) al empezar y se actualiza en el mismo pull request.
4. **Repositorio público.** Sin llaves, datos personales ni documentos internos.
5. **El resultado individual es privado.** Sin rankings ni evaluación de desempeño.
6. **La IA no inventa procedimientos.** Cita una fuente oficial o dice que no la encontró.
7. **Lo que no es real se rotula** "datos de demostración".

El detalle está en [gobernanza](docs/gobernanza.md) y en las [reglas de negocio](docs/producto/reglas.md).

## Normas que tenemos en cuenta

| Norma                | Qué aporta                                                                |
| -------------------- | ------------------------------------------------------------------------- |
| **MIPG, versión 7**  | Capacitar en servicio, compartir lo aprendido y hacer seguimiento         |
| **Ley 1581 de 2012** | Pedir permiso, recoger lo mínimo y permitir consultar y borrar            |
| **CONPES D.C. 42**   | Habilidades técnicas y socioemocionales, y meta de entidades certificadas |

Falta la validación jurídica. Cómo aplicamos cada una: [gobernanza](docs/gobernanza.md#normas-que-aplican).

## Technical guide

A typed monorepo with clear boundaries: **Effect** for application logic, **React + UI SDK** for the
interface, **XState** for flows, and **Alchemy** for infrastructure.

The current app is a working hello world: the web app calls the API, validates the response with a
shared Effect Schema, renders it through an Effect Atom, and drives an interactive counter with an
XState machine. There is no `useState` or `useEffect` anywhere.

### Quick start

```bash
bun install
bun run dev
```

- Web: <http://localhost:3000>
- API: <http://localhost:3001/api/hello>
- Health: <http://localhost:3001/api/health>

`bun run dev` starts the API with Bun and Vite with a proxy for `/api`.

### Repository layout

```text
govtech/
├── apps/
│   ├── api/                 Effect HTTP API + Bun dev server
│   └── web/                 React SPA (Vite, Tailwind, UI SDK, Atom, XState)
├── packages/
│   ├── asistente/           Azure Foundry model + MCP tools (channel-agnostic)
│   ├── domain/              Effect Schema contracts + HttpApi description
│   ├── infra/               Alchemy stack (Cloudflare Worker + Vite site)
│   ├── ui/                  shadcn/ui components with the UI SDK base
│   ├── utils/               Framework-free helpers
│   └── whatsapp/            Kapso transport + signed webhook + opt-in store
├── docs/                    Product, governance, status, architecture, conventions, ADRs
├── tools/oxlint/anti-slop/  Vendored anti-slop Oxlint plugin
├── AGENTS.md                Instructions for coding agents
└── oxlint.config.ts         Lint policy
```

Dependency direction is one-way:

```text
apps/web ──▶ packages/ui, packages/domain, packages/utils
apps/api ──▶ packages/asistente, packages/whatsapp, packages/domain, packages/utils
packages/whatsapp ──▶ packages/asistente, packages/domain, packages/utils
packages/asistente ──▶ packages/domain, packages/utils
packages/infra ──▶ apps/api (runtime) + apps/web (build)
packages/domain, packages/utils ──▶ no workspace dependencies
```

`packages/domain` is the contract. The API implements it; the web app consumes it. Neither side
redeclares request or response types.

### Stack

| Concern                   | Choice                              | Version        |
| ------------------------- | ----------------------------------- | -------------- |
| Runtime / package manager | Bun                                 | 1.3.10         |
| Language                  | TypeScript                          | 7.0.2          |
| Application logic         | Effect                              | 4.2.1          |
| React state               | Effect Atom (`@effect/atom-react`)  | 4.2.1          |
| UI flows                  | XState + `@xstate/react`            | 5.33.5 / 6.1.0 |
| UI                        | React                               | 19.3.1         |
| Styling                   | Tailwind CSS                        | 4.3.5          |
| Components                | shadcn/ui with `ui-sdk` base        | 4.24.1         |
| Build                     | Vite                                | 8.4.2          |
| Tests                     | Vitest                              | 5.1.2          |
| Lint                      | Oxlint + anti-slop                  | 1.97.0         |
| Infrastructure            | Alchemy + `@alchemy.run/cloudflare` | 2.0.0-beta.88  |
| Formatting                | Oxfmt                               | 0.82.0         |

Versions are pinned exactly on purpose. Two entries are the latest published releases but still
carry prerelease labels upstream: Alchemy v2 (`beta`) and UI SDK (`@ui-sdk/*`, `beta`). Effect itself
is the stable 4.x line. See [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md).

### How the hello world works

1. `packages/domain/src/hello.ts` declares `Hello` and `Health` with Effect Schema.
2. `packages/domain/src/routes.ts` owns the paths, and `packages/domain/src/api.ts` declares the
   HTTP API with `HttpApi`, `HttpApiGroup` and `HttpApiEndpoint` (`GET /api/hello`,
   `GET /api/health`).
3. `apps/api/src/app.ts` implements the handlers and builds a runtime-agnostic `ApiLive` layer.
4. Bun serves `ApiLive` locally through `HttpRouter.toWebHandler`.
5. `packages/infra/src/api-worker.ts` serves the same layer on Cloudflare through
   `HttpRouter.toHttpEffect`.
6. `apps/web/src/app/hello-atom.ts` fetches the endpoint and decodes it with the shared schema.
7. `apps/web/src/app/app.tsx` renders the atom with `useAtomValue` and the counter with
   `useMachine`.
8. `packages/infra/src/stack.ts` deploys both the Worker and the Vite site with one command.

### Scripts

| Command                     | What it does                               |
| --------------------------- | ------------------------------------------ |
| `bun run dev`               | API + web in parallel                      |
| `bun run dev:api`           | API only, watch mode                       |
| `bun run dev:web`           | Vite only                                  |
| `bun run build`             | Production web build                       |
| `bun run typecheck`         | `tsc --noEmit` in every workspace          |
| `bun run lint`              | Oxlint with type-aware rules and anti-slop |
| `bun run lint:fix`          | Oxlint with fixes                          |
| `bun run fmt` / `fmt:check` | Oxfmt write / check                        |
| `bun run test`              | Domain, utils and API tests                |
| `bun run check`             | Lint + typecheck + tests + build           |
| `bun run infra:plan`        | Alchemy dry run                            |
| `bun run infra:deploy`      | Deploy Worker + site                       |
| `bun run infra:destroy`     | Destroy the stack                          |

### Deploy

Alchemy deploys the API Worker and the Vite site as one stack:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=...
bun run infra:plan
bun run infra:deploy
```

The web build receives `VITE_API_URL` from Alchemy, so the deployed bundle points at the deployed
Worker without a checked-in URL. Stages isolate resources:

```bash
bun run infra:deploy -- --stage pr-42
```

See [`docs/infrastructure.md`](docs/infrastructure.md) for details.

### Conventions

- **No `useState`, `useEffect` or `useLayoutEffect`.** Async and shared state belongs in Effect
  Atoms; interaction flows belong in XState machines. The lint policy enforces the imports.
- **Schema at the boundary.** Parse unknown input with Effect Schema before it enters the domain.
- **Typed errors.** Return tagged errors from Effect programs; do not throw across package
  boundaries.
- **No type assertions.** `as` is rejected by both anti-slop and TypeScript lint rules. Use
  schemas, guards and constructors instead.
- **UI components live in `packages/ui`.** Add them with the shadcn CLI, not by hand in the app.
- **Pinned versions.** Dependencies use exact versions, not ranges.

The full policy is in [`docs/conventions.md`](docs/conventions.md).

### Lint policy

Oxlint runs with `--type-aware` plus the vendored [anti-slop](https://github.com/dmmulroy/anti-slop)
plugin. The rule set is based on the reference configuration in
[dmmulroy/overseer](https://github.com/dmmulroy/overseer): the same generic anti-slop and TypeScript
rules, with `no-record-type` replaced by its current successor `no-unsafe-dictionary-type`. Local
additions include the Effect rule group, the React hook ban, React hook rules and
`import/no-cycle`; overseer-specific and Vite+ rules are omitted. See
[`docs/conventions.md`](docs/conventions.md#vendored-anti-slop-plugin) for the exact deltas and
update instructions.

### Technical documentation

Full index: [`docs/README.md`](docs/README.md).

- [`docs/architecture.md`](docs/architecture.md)
- [`docs/conventions.md`](docs/conventions.md)
- [`docs/development.md`](docs/development.md)
- [`docs/infrastructure.md`](docs/infrastructure.md)
- [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md)
