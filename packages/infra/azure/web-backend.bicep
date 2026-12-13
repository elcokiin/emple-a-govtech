// Attaches the API Container App as a Linked Backend of the Static Web App so `/api/*`
// travels on the same origin as the SPA (no third-party cookie issues with Better Auth).
param nombreSitioWeb string
param apiContainerAppId string
param ubicacionApi string

resource sitio 'Microsoft.Web/staticSites@2023-12-01' existing = {
  name: nombreSitioWeb
}

resource backend 'Microsoft.Web/staticSites/linkedBackends@2023-12-01' = {
  parent: sitio
  name: 'api'
  properties: {
    backendResourceId: apiContainerAppId
    region: ubicacionApi
  }
}

output backendId string = backend.id
