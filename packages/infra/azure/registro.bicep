// Azure Container Registry (Basic) for the Bun API OCI image. Admin user stays disabled;
// Azure Container Apps authenticates via the user-assigned Managed Identity with AcrPull.
param ubicacion string
param entorno string
param identidadPrincipalId string

// Globally unique, alphanumeric, 5-50 characters, stable per resource group.
var nombre = take('acrcuidador${uniqueString(resourceGroup().id)}', 50)

// Built-in role: AcrPull
var rolAcrPull = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '7f951dda-4ed3-4680-a7ca-43fe172d538d'
)

resource registro 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: nombre
  location: ubicacion
  sku: {
    name: 'Basic'
  }
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    adminUserEnabled: false
  }
}

resource permisoPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registro.id, identidadPrincipalId, rolAcrPull)
  scope: registro
  properties: {
    principalId: identidadPrincipalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: rolAcrPull
  }
}

output id string = registro.id
output nombre string = registro.name
output loginServer string = registro.properties.loginServer
