// Azure Container Apps hosting the Bun API (`apps/api/src/produccion.ts`) and an optional daily
// scheduled Job for permit expiration checks (`packages/catalogo/scripts/vencimientos.ts`).
// All sensitive values are referenced from Azure Key Vault via the user-assigned Managed Identity.
param ubicacion string
param entorno string
param identidadId string
param registroLoginServer string
param bovedaUri string
param urlSitioWeb string
param origenesConfiablesExtra array = []
param imagenApi string = 'mcr.microsoft.com/k8se/quickstart:latest'
param secretosActivos array = []
param habilitarJobVencimientos bool = false
param azureFoundryEndpoint string = 'https://aifoundryhack.services.ai.azure.com/openai/v1'
param azureFoundryDeployment string = 'gpt-4.1-mini'
param kapsoApiBaseUrl string = 'https://api.kapso.ai'
param kapsoPhoneNumberId string = '1447526541786355'
param kapsoTemplateRecordatorio string = ''
param personalizadorProveedor string = 'auto'
@description('ElevenLabs voice id for the simulated citizen; empty = text only.')
param elevenlabsVozId string = 'b2htR0pMe28pYwCY9gnP'
param sembrarCuentasDemo bool = false
param activarJuezDemo bool = false

var esBootstrap = imagenApi == 'mcr.microsoft.com/k8se/quickstart:latest'
var puertoContenedor = esBootstrap ? 80 : 3001
var rutaSalud = esBootstrap ? '/' : '/api/health'

var mapaSecretos = {
  'catalogo-database-url': 'CATALOGO_DATABASE_URL'
  'catalogo-clave-cifrado': 'CATALOGO_CLAVE_CIFRADO'
  'catalogo-storage-connection-string': 'CATALOGO_STORAGE_CONNECTION_STRING'
  'better-auth-secret': 'BETTER_AUTH_SECRET'
  'azure-foundry-api-key': 'AZURE_FOUNDRY_API_KEY'
  'anthropic-api-key': 'ANTHROPIC_API_KEY'
  'elevenlabs-api-key': 'ELEVENLABS_API_KEY'
  'croma-api-key': 'CROMA_API_KEY'
  'typesafe-api-key': 'TYPESAFE_API_KEY'
  'kapso-api-key': 'KAPSO_API_KEY'
  'kapso-webhook-secret': 'KAPSO_WEBHOOK_SECRET'
  'avisos-token': 'AVISOS_TOKEN'
  'catalogo-mcp-token': 'CATALOGO_MCP_TOKEN'
}

var secretosConfig = [
  for nombreSecreto in secretosActivos: {
    name: nombreSecreto
    keyVaultUrl: '${bovedaUri}secrets/${nombreSecreto}'
    identity: identidadId
  }
]

var envSecretos = [
  for nombreSecreto in secretosActivos: {
    name: mapaSecretos[nombreSecreto]
    secretRef: nombreSecreto
  }
]

var origenesConfiables = join(concat([urlSitioWeb], origenesConfiablesExtra), ',')

var envPlanas = [
  { name: 'NODE_ENV', value: 'production' }
  { name: 'HOST', value: '0.0.0.0' }
  { name: 'PORT', value: '3001' }
  { name: 'APP_WEB_URL', value: urlSitioWeb }
  { name: 'BETTER_AUTH_URL', value: urlSitioWeb }
  { name: 'BETTER_AUTH_TRUSTED_ORIGINS', value: origenesConfiables }
  { name: 'CATALOGO_USUARIOS_PRUEBA', value: 'false' }
  { name: 'SEMBRAR_CUENTAS_DEMO', value: sembrarCuentasDemo ? 'true' : 'false' }
  { name: 'JUEZ_DEMO', value: activarJuezDemo ? '1' : '0' }
  { name: 'AZURE_FOUNDRY_ENDPOINT', value: azureFoundryEndpoint }
  { name: 'AZURE_FOUNDRY_DEPLOYMENT', value: azureFoundryDeployment }
  { name: 'KAPSO_API_BASE_URL', value: kapsoApiBaseUrl }
  { name: 'KAPSO_PHONE_NUMBER_ID', value: kapsoPhoneNumberId }
  { name: 'KAPSO_TEMPLATE_RECORDATORIO', value: kapsoTemplateRecordatorio }
  { name: 'PERSONALIZADOR_PROVEEDOR', value: personalizadorProveedor }
  { name: 'ELEVENLABS_VOZ_ID', value: elevenlabsVozId }
]

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-cuidador-${entorno}'
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource entornoAca 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-cuidador-${entorno}'
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-cuidador-api-${entorno}'
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identidadId}': {}
    }
  }
  properties: {
    managedEnvironmentId: entornoAca.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: puertoContenedor
        transport: 'http'
        allowInsecure: false
      }
      registries: [
        {
          server: registroLoginServer
          identity: identidadId
        }
      ]
      secrets: secretosConfig
    }
    template: {
      containers: [
        {
          name: 'api'
          image: imagenApi
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: concat(envPlanas, envSecretos)
          probes: [
            {
              type: 'Startup'
              httpGet: {
                path: rutaSalud
                port: puertoContenedor
              }
              initialDelaySeconds: 5
              periodSeconds: 5
              failureThreshold: 12
            }
            {
              type: 'Readiness'
              httpGet: {
                path: rutaSalud
                port: puertoContenedor
              }
              periodSeconds: 10
              failureThreshold: 3
            }
            {
              type: 'Liveness'
              httpGet: {
                path: rutaSalud
                port: puertoContenedor
              }
              periodSeconds: 30
              failureThreshold: 3
            }
          ]
        }
      ]
      // Kept at 1 replica while simulator attempts and MCP query metrics remain in-memory.
      // Once persisted to PostgreSQL, minReplicas/maxReplicas can scale dynamically.
      scale: {
        minReplicas: 1
        maxReplicas: 1
      }
    }
  }
}

var secretosJobNombres = filter(
  secretosActivos,
  (s) => s == 'catalogo-database-url' || s == 'catalogo-clave-cifrado'
)

var secretosJobConfig = [
  for nombreSecreto in secretosJobNombres: {
    name: nombreSecreto
    keyVaultUrl: '${bovedaUri}secrets/${nombreSecreto}'
    identity: identidadId
  }
]

var envJobSecretos = [
  for nombreSecreto in secretosJobNombres: {
    name: mapaSecretos[nombreSecreto]
    secretRef: nombreSecreto
  }
]

resource jobVencimientos 'Microsoft.App/jobs@2024-03-01' = if (!esBootstrap && habilitarJobVencimientos && contains(secretosActivos, 'catalogo-database-url')) {
  name: 'job-cuidador-vencimientos-${entorno}'
  location: ubicacion
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identidadId}': {}
    }
  }
  properties: {
    environmentId: entornoAca.id
    configuration: {
      triggerType: 'Schedule'
      replicaTimeout: 300
      replicaRetryLimit: 1
      scheduleTriggerConfig: {
        // 11:00 UTC = 06:00 AM Bogota (UTC-5), daily.
        cronExpression: '0 11 * * *'
        parallelism: 1
        replicaCompletionCount: 1
      }
      registries: [
        {
          server: registroLoginServer
          identity: identidadId
        }
      ]
      secrets: secretosJobConfig
    }
    template: {
      containers: [
        {
          name: 'vencimientos'
          image: imagenApi
          command: ['bun', 'run', 'packages/catalogo/scripts/vencimientos.ts']
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: concat([{ name: 'NODE_ENV', value: 'production' }], envJobSecretos)
        }
      ]
    }
  }
}

output id string = api.id
output nombre string = api.name
output fqdn string = api.properties.configuration.ingress.fqdn
output url string = 'https://${api.properties.configuration.ingress.fqdn}'
output entornoAcaNombre string = entornoAca.name
output logAnalyticsNombre string = logs.name
