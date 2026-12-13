// Azure resources of the content catalog (ADR 0002). Subscription scope: creates the resource
// group and deploys the catalog storage into it. Review with `bun run infra:azure:plan` (what-if)
// before `bun run infra:azure:deploy`. The database is the existing HorizonDB cluster, not here.
targetScope = 'subscription'

@description('Azure region. East US, next to the HorizonDB cluster.')
param ubicacion string = 'eastus'

@description('Resource group of the catalog.')
param grupo string = 'rg-cuidadores-dev'

@description('Origins allowed to upload and read files from the browser (CORS).')
param origenesPermitidos array = [
  'http://localhost:3000'
  'http://127.0.0.1:3000'
]

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: grupo
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: 'dev'
  }
}

module almacenamiento 'almacenamiento.bicep' = {
  name: 'catalogo-almacenamiento'
  scope: rg
  params: {
    ubicacion: ubicacion
    origenesPermitidos: origenesPermitidos
  }
}

output grupo string = rg.name
output cuentaAlmacenamiento string = almacenamiento.outputs.nombre
