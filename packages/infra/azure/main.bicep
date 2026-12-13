// Full Azure deployment for Ruta del Cuidador (ADR 0002):
// - User-assigned Managed Identity (RBAC for ACR pull & Key Vault reads)
// - Azure Container Registry (Basic) for the Bun API OCI image
// - Azure Key Vault (RBAC) for all API keys, database URLs and auth secrets
// - Azure Blob Storage (private `material` and `evidencias` containers with SAS + CORS)
// - Azure Static Web Apps (Standard) serving `apps/web/dist` with `/api/*` Linked Backend
// - Azure Container Apps (Bun API + Catalog MCP + daily permit expiration Job) + Log Analytics
//
// The PostgreSQL database (HorizonDB) and Azure AI Foundry live in their existing resource groups.
// Review with `bun run infra:azure:plan` (what-if) before `bun run infra:azure:deploy`.
targetScope = 'subscription'

@description('Deployment environment name (e.g. dev, prod).')
param entorno string = 'dev'

@description('Primary Azure region. East US, next to HorizonDB and AI Foundry.')
param ubicacion string = 'eastus'

@description('Azure Static Web Apps region (SWA supports westus2, centralus, eastus2, westeurope, eastasia).')
param ubicacionWeb string = 'centralus'

@description('Resource group name.')
param grupo string = 'rg-cuidadores-${entorno}'

@description('Additional origins allowed for Storage CORS and Better Auth (e.g. localhost in dev, custom domain in prod).')
param origenesAdicionales array = []

@description('OCI image for the Bun API container. Defaults to a bootstrap image for day-0 provisioning before `az acr build`.')
param imagenApi string = 'mcr.microsoft.com/k8se/quickstart:latest'

@description('Key Vault secret names already populated and ready to bind into the Container App.')
param secretosActivos array = []

@description('Enable the daily scheduled Container Apps Job for permit expiration review.')
param habilitarJobVencimientos bool = false

@description('Azure AI Foundry OpenAI v1 endpoint.')
param azureFoundryEndpoint string = 'https://aifoundryhack.services.ai.azure.com/openai/v1'

@description('Azure AI Foundry deployment name.')
param azureFoundryDeployment string = 'gpt-4.1-mini'

@description('Kapso WhatsApp API base URL.')
param kapsoApiBaseUrl string = 'https://api.kapso.ai'

@description('Meta WhatsApp phone number ID configured in Kapso.')
param kapsoPhoneNumberId string = '1447526541786355'

@description('Optional approved WhatsApp UTILITY template name for practice reminders.')
param kapsoTemplateRecordatorio string = ''

@description('Default AI provider for entity material personalization: auto | claude | foundry.')
param personalizadorProveedor string = 'auto'

@description('ElevenLabs voice id for the simulated citizen (a Colombian voice from the ElevenLabs library); empty = text only.')
param elevenlabsVozId string = 'b2htR0pMe28pYwCY9gnP'

@description('Seed fictional demo login accounts on API startup (keep false in production).')
param sembrarCuentasDemo bool = false

@description('Enable demonstration judge in the simulator (dev/hackathon demos only; false in production).')
param activarJuezDemo bool = false

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: grupo
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
}

module identidad 'identidad.bicep' = {
  name: 'identidad-${entorno}'
  scope: rg
  params: {
    ubicacion: ubicacion
    entorno: entorno
  }
}

module registro 'registro.bicep' = {
  name: 'registro-${entorno}'
  scope: rg
  params: {
    ubicacion: ubicacion
    entorno: entorno
    identidadPrincipalId: identidad.outputs.principalId
  }
}

module secretos 'secretos.bicep' = {
  name: 'secretos-${entorno}'
  scope: rg
  params: {
    ubicacion: ubicacion
    entorno: entorno
    identidadPrincipalId: identidad.outputs.principalId
  }
}

module web 'web.bicep' = {
  name: 'web-${entorno}'
  scope: rg
  params: {
    ubicacionWeb: ubicacionWeb
    entorno: entorno
  }
}

var origenesPermitidos = concat([web.outputs.url], origenesAdicionales)

module almacenamiento 'almacenamiento.bicep' = {
  name: 'catalogo-almacenamiento'
  scope: rg
  params: {
    ubicacion: ubicacion
    entorno: entorno
    origenesPermitidos: origenesPermitidos
  }
}

module api 'api.bicep' = {
  name: 'api-${entorno}'
  scope: rg
  params: {
    ubicacion: ubicacion
    entorno: entorno
    identidadId: identidad.outputs.id
    registroLoginServer: registro.outputs.loginServer
    bovedaUri: secretos.outputs.uri
    urlSitioWeb: web.outputs.url
    origenesConfiablesExtra: origenesAdicionales
    imagenApi: imagenApi
    secretosActivos: secretosActivos
    habilitarJobVencimientos: habilitarJobVencimientos
    azureFoundryEndpoint: azureFoundryEndpoint
    azureFoundryDeployment: azureFoundryDeployment
    kapsoApiBaseUrl: kapsoApiBaseUrl
    kapsoPhoneNumberId: kapsoPhoneNumberId
    kapsoTemplateRecordatorio: kapsoTemplateRecordatorio
    personalizadorProveedor: personalizadorProveedor
    elevenlabsVozId: elevenlabsVozId
    sembrarCuentasDemo: sembrarCuentasDemo
    activarJuezDemo: activarJuezDemo
  }
}

module webBackend 'web-backend.bicep' = {
  name: 'web-backend-${entorno}'
  scope: rg
  params: {
    nombreSitioWeb: web.outputs.nombre
    apiContainerAppId: api.outputs.id
    ubicacionApi: ubicacion
  }
}

output grupo string = rg.name
output cuentaAlmacenamiento string = almacenamiento.outputs.nombre
output registroContenedores string = registro.outputs.nombre
output registroLoginServer string = registro.outputs.loginServer
output keyVaultNombre string = secretos.outputs.nombre
output keyVaultUri string = secretos.outputs.uri
output webNombre string = web.outputs.nombre
output webUrl string = web.outputs.url
output apiNombre string = api.outputs.nombre
output apiUrl string = api.outputs.url
