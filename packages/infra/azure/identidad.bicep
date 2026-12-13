// User-assigned Managed Identity shared by the API Container App and scheduled Jobs.
// Creating it before ACR and Key Vault allows RBAC roles (AcrPull, Key Vault Secrets User)
// to exist before the Container App pulls its first image or resolves secrets.
param ubicacion string
param entorno string

var nombre = 'id-cuidador-${entorno}'

resource identidad 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: nombre
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
}

output id string = identidad.id
output principalId string = identidad.properties.principalId
output clientId string = identidad.properties.clientId
output nombre string = identidad.name
