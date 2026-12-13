// Private Blob Storage for teaching material and permit evidence (scope §3.7, §3.8). Nothing is
// public: the app reads and writes through short-lived signed URLs (SAS).
param ubicacion string
param entorno string = 'dev'
param origenesPermitidos array

// Globally unique, lowercase, at most 24 characters, stable for this resource group.
var nombre = take('stcuidador${uniqueString(resourceGroup().id)}', 24)

resource cuenta 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: nombre
  location: ubicacion
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  tags: {
    proyecto: 'ruta-del-cuidador'
    entorno: entorno
  }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowSharedKeyAccess: true
  }
}

resource blob 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: cuenta
  name: 'default'
  properties: {
    cors: {
      corsRules: [
        {
          allowedOrigins: origenesPermitidos
          allowedMethods: [
            'GET'
            'HEAD'
            'PUT'
            'OPTIONS'
          ]
          allowedHeaders: [
            'content-type'
            'x-ms-blob-type'
            'x-ms-version'
            'x-ms-date'
          ]
          exposedHeaders: [
            'etag'
          ]
          maxAgeInSeconds: 3600
        }
      ]
    }
  }
}

resource material 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blob
  name: 'material'
  properties: {
    publicAccess: 'None'
  }
}

resource evidencias 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blob
  name: 'evidencias'
  properties: {
    publicAccess: 'None'
  }
}

output nombre string = cuenta.name
output id string = cuenta.id
