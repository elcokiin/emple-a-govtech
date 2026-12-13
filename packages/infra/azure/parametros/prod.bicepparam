using '../main.bicep'

param entorno = 'prod'
param ubicacion = 'eastus'
param ubicacionWeb = 'centralus'
param grupo = 'rg-cuidadores-prod'
param origenesAdicionales = []
param habilitarJobVencimientos = true
param sembrarCuentasDemo = false
param activarJuezDemo = false
