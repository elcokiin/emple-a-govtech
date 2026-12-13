# ADR 0002: Postgres and Azure Blob Storage for the content catalog

- Status: proposed (needs approval from the architecture owner, see [governance](../gobernanza.md#quién-decide))
- Date: 2026-12-12

## Context

The content catalog ([scope](../producto/Alcance_Catalogo_MiRuta_RetoDiario.md),
[plan](../producto/plan-catalogo.md)) stores drafts, versions, approvals, insert-only usage permits
with evidence files, and uploaded teaching material. ADR 0001 ships a stateless Worker on Cloudflare
and has no database or file storage.

The scope document targets Azure with Postgres and Blob Storage, which also matches the
[Azure proposal for the Alcaldía](../producto/azure-y-costos.md). The team has an Azure subscription
with free credits.

## Decision

| Concern        | Choice                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------ |
| Database       | Azure HorizonDB (PostgreSQL 17 compatible), existing cluster `database` in resource group `AIFoundryHack`, East US |
| Files          | Azure Blob Storage, private containers for material and for permit evidence                                        |
| Data access    | `@effect/sql-pg` in Azure; `@effect/sql-pglite` locally and in tests (same SQL)                                    |
| Local files    | Azurite                                                                                                            |
| Events         | Transactional `outbox` table; Azure Service Bus in the cloud                                                       |
| API runtime    | The existing `ApiLive` layer, served by the Bun adapter in Azure Container Apps                                    |
| Infrastructure | Bicep under `packages/infra/azure`, applied after a reviewed `what-if`                                             |

Catalog persistence lives in a new `packages/catalogo` that exposes Effect layers; `apps/api` stays
runtime-agnostic. Invariants that can be database constraints are constraints (author differs from
reviewer, insert-only permit and review history, one PIN rule in force per date).

## Consequences

Positive:

- Real relational constraints and an auditable history for permits.
- No Docker needed locally: PGlite runs Postgres in process.
- Aligned with the Azure proposal for the Alcaldía.

Negative:

- Two deployment targets until the team decides where the demo is published (Cloudflare or Azure).
- New dependencies: `@effect/sql-pg`, `@effect/sql-pglite`, `@azure/storage-blob`, Azurite.
- Free-account credits expire 30 days after sign-up. The cluster stays up for about 72 hours around the
  hackathon and is then deleted; its public access must be limited by firewall rules meanwhile.
- HorizonDB is a new service; its cost against the free credits must be watched in Cost Management.
- The Cloudflare Worker cannot reach this database without extra work; the catalog API runs in Azure.

## Alternatives considered

- **Cloudflare D1 and R2:** fits ADR 0001, but SQLite lacks the constraints and triggers the permit
  history relies on, and diverges from the scope document.
- **ClickHouse** (branch `chore/clickhouse-infisical`): an analytics store; a poor fit for
  transactional drafts, approvals and insert-only records.
