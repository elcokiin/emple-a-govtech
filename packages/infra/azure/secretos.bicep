// Azure Key Vault (RBAC authorization) for all API keys, database URLs and auth secrets.
// No secrets are stored in Bicep, git, .env files or Docker images.
param ubicacion string
param entorno string
param identidadPrincipalId string

// Globally unique, 3-24 characters, letters/digits/hyphens.
var nombre = take('kv-cuid-${entorno}-${uniqueString(resourceGroup().id)}', 24)

// Built-in role: Key Vault Secrets User
var rolLeerSecretos = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '4633458b-17de-408a-b874-0445c86b69e6'
)

resource boveda 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: nombre
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: entorno == 'prod' ? 90 : 7
    publicNetworkAccess: 'Enabled'
  }
}

resource permisoLectura 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(boveda.id, identidadPrincipalId, rolLeerSecretos)
  scope: boveda
  properties: {
    principalId: identidadPrincipalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: rolLeerSecretos
  }
}

output id string = boveda.id
output nombre string = boveda.name
output uri string = boveda.properties.vaultUri
