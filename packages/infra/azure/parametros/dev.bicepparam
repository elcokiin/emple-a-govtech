using '../main.bicep'

param entorno = 'dev'
param ubicacion = 'eastus'
param ubicacionWeb = 'centralus'
param grupo = 'rg-cuidadores-dev'
param origenesAdicionales = [
  'http://localhost:3000'
  'http://127.0.0.1:3000'
]
param habilitarJobVencimientos = false
param sembrarCuentasDemo = true
param activarJuezDemo = true
