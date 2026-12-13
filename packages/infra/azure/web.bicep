// Azure Static Web Apps (Standard) serving apps/web/dist with SPA fallback.
// Standard tier is required to attach Azure Container Apps as a Linked Backend under `/api/*`,
// keeping browser requests and Better Auth cookies strictly same-origin.
param ubicacionWeb string
param entorno string

var nombre = 'swa-cuidador-${entorno}'

resource sitio 'Microsoft.Web/staticSites@2023-12-01' = {
  name: nombre
  location: ubicacionWeb
  sku: {
    name: 'Standard'
    tier: 'Standard'
  }
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
  }
}

output id string = sitio.id
output nombre string = sitio.name
output defaultHostname string = sitio.properties.defaultHostname
output url string = 'https://${sitio.properties.defaultHostname}'
