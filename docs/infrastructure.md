# Infrastructure

## What the Azure stack owns

`packages/infra/azure/main.bicep` declares the full Azure deployment (subscription scope, Bicep IaC,
aligned with [ADR 0002](adr/0002-catalogo-postgres-azure.md) and
[azure-y-costos.md](producto/azure-y-costos.md)):

| Module                                                                 | Azure resource                                 | Purpose                                                                          |
| ---------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| [`identidad.bicep`](../packages/infra/azure/identidad.bicep)           | User-Assigned Managed Identity                 | Passwordless RBAC (`AcrPull` + `Key Vault Secrets User`) for ACA and Jobs        |
| [`registro.bicep`](../packages/infra/azure/registro.bicep)             | Azure Container Registry (Basic)               | Hosts the Bun API OCI image (`Dockerfile`), built via `az acr build`             |
| [`secretos.bicep`](../packages/infra/azure/secretos.bicep)             | Azure Key Vault (RBAC)                         | Stores all API keys, DB URLs and auth secrets; never in `.env` or Docker image   |
| [`almacenamiento.bicep`](../packages/infra/azure/almacenamiento.bicep) | Storage Account (`material`, `evidencias`)     | Private Blob Storage with 15-min SAS URLs and CORS for the Static Web App        |
| [`web.bicep`](../packages/infra/azure/web.bicep)                       | Azure Static Web Apps (Standard)               | Serves `apps/web/dist` with SPA fallback (`staticwebapp.config.json`)            |
| [`api.bicep`](../packages/infra/azure/api.bicep)                       | Log Analytics + Container Apps + scheduled Job | Runs `apps/api/src/produccion.ts` (Bun 1.3.10) + `/mcp` + daily permit check     |
| [`web-backend.bicep`](../packages/infra/azure/web-backend.bicep)       | Static Web App Linked Backend (`/api/*`)       | Routes `/api/*` from the SPA to ACA on the **same origin** (first-party cookies) |

The existing **HorizonDB** PostgreSQL 17 cluster (`AIFoundryHack`) and **Azure AI Foundry**
(`govtech-ai-foundry`) stay in their existing resource groups and are referenced via configuration
and Key Vault.

## Regions and scaling

- **Primary region (`ubicacion`):** `eastus` — next to HorizonDB and AI Foundry (`eastus2` is
  blocked by policy on `Azure for Students`).
- **Static Web Apps region (`ubicacionWeb`):** `centralus` (Azure Static Web Apps is only available
  in `westus2`, `centralus`, `eastus2`, `westeurope`, `eastasia`).
- **Container Apps replicas:** pinned to `minReplicas: 1` / `maxReplicas: 1` while simulator
  attempts and MCP query counts live in memory. WhatsApp opt-in preferences (`AvisosStore`),
  catarsis, catalog and Better Auth sessions all persist in PostgreSQL.

## Deployment workflow

### 1. Preview and bootstrap infrastructure (`what-if` first)

```bash
az login
bun run infra:azure:plan     # dev (what-if, changes nothing)
bun run infra:azure:deploy   # dev (provisions RG, Identity, ACR, Key Vault, Storage, SWA, ACA)
```

For production, use `bun run infra:azure:plan:prod` and `bun run infra:azure:deploy:prod`
(parameters live in `packages/infra/azure/parametros/dev.bicepparam` and `prod.bicepparam`).

On day 0, `api.bicep` boots with a placeholder image (`mcr.microsoft.com/k8se/quickstart:latest`)
so ACR and Key Vault can be created before the first image build and secret upload.

### 2. Upload secrets to Key Vault (zero plaintext keys in `.env` or Docker)

Grant your own user `Key Vault Secrets Officer` on the new vault (or `Key Vault Secrets User` for
read-only local dev), then migrate existing keys out of `.env` into Key Vault:

```bash
bun run infra:azure:secretos:subir -- --vault <keyVaultNombre>
bun run infra:azure:secretos:listar -- --vault <keyVaultNombre>
```

Once uploaded, **delete the secret values from your local `.env`**. To run locally with real
credentials without putting them back into `.env`, set `AZURE_KEY_VAULT_NAME=<keyVaultNombre>` and
run:

```bash
bun run dev:azure
```

`dev:azure` reads the enabled secrets from Key Vault via Azure CLI into process memory only and
starts `bun run dev` without touching disk.

### 3. Build and publish the Bun API container

- **GitHub Actions (recommended — works on all Azure subscriptions, including free/student):**
  [`.github/workflows/azure-deploy.yml`](../.github/workflows/azure-deploy.yml) builds the root
  `Dockerfile` with Docker Buildx on `ubuntu-latest`, pushes to ACR (`az acr login` + `docker push`),
  resolves enabled secrets from Key Vault, updates the Container App via Bicep, deploys
  `apps/web/dist` to Static Web Apps and probes `/api/health`.
  It authenticates passwordlessly via **Azure OIDC** (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
  `AZURE_SUBSCRIPTION_ID` stored as GitHub repository secrets; the identity needs `Contributor` on
  the subscription/RG, `AcrPush` on ACR and `Key Vault Secrets User` on Key Vault).
- **Local Docker (optional):** `az acr login --name <registroContenedores>` followed by
  `docker build -t <registroLoginServer>/govtech-api:latest .` and `docker push`.
  _(Note: `az acr build` / ACR Tasks returns `TasksOperationsNotAllowed` on free/student
  subscriptions)._

### 4. Activate the API image and Key Vault bindings in ACA

Pass the built image and the `secretosActivos` list printed by `infra:azure:secretos:listar`:

```bash
az deployment sub create \
  --location eastus \
  --template-file packages/infra/azure/main.bicep \
  --parameters packages/infra/azure/parametros/dev.bicepparam \
  --parameters imagenApi=<registroLoginServer>/govtech-api:latest \
  --parameters 'secretosActivos=["catalogo-database-url","catalogo-clave-cifrado","catalogo-storage-connection-string","better-auth-secret"]' \
  --name cuidadores-dev
```

### 5. Build and deploy the web frontend (`apps/web`)

Because Static Web Apps proxies `/api/*` via Linked Backend on the same origin, build `apps/web`
with `VITE_API_URL` empty (the default):

```bash
bun run build
npx @azure/static-web-apps-cli deploy apps/web/dist --deployment-token <SWA_DEPLOYMENT_TOKEN> --env production
```

Retrieve `<SWA_DEPLOYMENT_TOKEN>` with:

```bash
az staticwebapp secrets list -g rg-cuidadores-dev -n swa-cuidador-dev --query properties.apiKey -o tsv
```

### 6. Update external integrations

- **HorizonDB firewall:** allow Azure services (or configure VNet / Private Endpoint) so the
  Container App can reach `database.rw.bb2e8deadf35.eastus.horizondb.azure.com:5432`.
- **Kapso webhook:** point the webhook URL to `https://<webUrl>/api/avisos/webhook` (same origin via
  SWA Linked Backend, or directly to `https://<apiUrl>/api/avisos/webhook`).
- **External MCP clients:** the Cuidadores Catalog & Manual V3 MCP server is exposed at
  `https://<webUrl>/api/mcp` (Streamable HTTP, protocols `2026-07-28` and `2025-11-25`) in addition
  to the internal `/mcp` route. To require Bearer authentication from external clients, store
  `catalogo-mcp-token` in Key Vault (`kv-cuid-dev-*`) and re-run the deploy workflow.

### Cleanup

Delete every resource in an environment by deleting its resource group:

```bash
az group delete -n rg-cuidadores-dev
```

## Connecting to HorizonDB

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
3. Ensure your Azure account has `Key Vault Secrets User` on `kv-cuid-dev-*` and use
   `bun run dev:azure`, or (temporarily) set `CATALOGO_DATABASE_URL` and `CATALOGO_CLAVE_CIFRADO`.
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

**Using it from the app:** with `CATALOGO_DATABASE_URL` set, `bun run dev` and
`bun run catalogo:cargar` use HorizonDB. `CATALOGO_CLAVE_CIFRADO` must be the same 32-byte base64
key for the whole team. Leave `CATALOGO_DATABASE_URL` empty to fall back to local in-memory PGlite.

- Never edit a migration that already ran in HorizonDB; add a new migration with the next number
  (`12_...` onward, since migrations `1` through `11_avisos_preferencias` exist in
  `packages/catalogo/src/migraciones/index.ts`).

**Demo data:** `bun --env-file=.env packages/catalogo/scripts/cargar-demo.ts` loads the demo
sessions, learning route and Cuéntame entries for the demo `servidor` account. Simulator practices
are kept in memory, not in the database.
