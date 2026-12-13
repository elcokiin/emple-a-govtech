# WhatsApp con Kapso y asistente en Azure Foundry

Cubre la integración técnica de [HU-18](../backlog/historias.md) (avisos) y la base de
[HU-21](../backlog/historias.md) (respuestas con IA). Kapso entrega los webhooks firmados y envía los
mensajes; el modelo y las herramientas están en `packages/asistente`.

> El alcance funcional del canal está en [WhatsApp: asistente y avisos](whatsapp.md).

**Estado:** el asistente (`packages/asistente`) enruta con Jev (`@effect/ai-typesafe`), llama al
modelo desplegado en Azure AI Foundry (`@effect/ai-openai-compat`) y consulta bases oficiales de
Croma en Code Mode o servidores MCP remotos por Streamable HTTP (`McpClient`). El canal de WhatsApp
(`packages/whatsapp`) recibe, verifica y responde, con un segundo mensaje cuando el enrutador detecta
una pantalla. Falta que Meta apruebe la plantilla y conectar el corpus documental.

## URLs de la demo

| Parte   | URL                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------- |
| API     | `https://govtech-api-live-cokiin-fiewtrymanz6ww6r.tenjodiego961.workers.dev`                    |
| Web     | `https://govtech-web-live-cokiin-crqkkpwwijoudu6m.tenjodiego961.workers.dev`                    |
| Webhook | `https://govtech-api-live-cokiin-fiewtrymanz6ww6r.tenjodiego961.workers.dev/api/webhooks/kapso` |

## Arquitectura por paquetes

```text
packages/asistente (@govtech/asistente)   ← agnóstico al canal (WhatsApp y web)
  ├─ config.ts      AZURE_FOUNDRY_*, TYPESAFE_*, CROMA_* y lista opcional de MCP_SERVERS
  ├─ modelo.ts      LanguageModel sobre Azure Foundry (@effect/ai-openai-compat)
  ├─ enrutador.ts   Jev (@effect/ai-typesafe): ruta del servidor, fuentes y segundo mensaje
  ├─ mcp.ts         McpClient (Streamable HTTP) → Toolkit combinado por turno
  ├─ croma-codemode.ts     Croma MCP en Code Mode (croma_buscar + croma_ejecutar)
  ├─ registro-consultas.ts conteo por base oficial, sin datos personales
  └─ asistente.ts   oculta PII + loop agéntico (Chat) con herramientas MCP

packages/whatsapp (@govtech/whatsapp)     ← capa del canal WhatsApp
  ├─ config.ts     credenciales de Kapso y token de avisos
  ├─ firma.ts      verificación HMAC-SHA256 sobre bytes crudos (crypto.subtle)
  ├─ store.ts      preferencias de avisos (memoria local / KV en Cloudflare)
  ├─ cliente.ts    servicio WhatsApp + adaptador Kapso (reemplazable por ACS)
  └─ webhook.ts    procesarWebhookKapso → llama a Asistente → responde por WhatsApp

apps/api (@govtech/api)                   ← recibe la petición y delega (Bun / Workers)
  ├─ POST /api/webhooks/kapso      delega a procesarWebhookKapso
  ├─ POST /api/asistente           llama al servicio Asistente
  ├─ GET /api/asistente/fuentes    totales por base oficial para el panel
  └─ POST/GET /api/avisos*         gestiona opt-in y envío de recordatorios
```

## Cómo funciona

```text
servidor (WhatsApp)
  ▼  envía cualquier mensaje de texto
Kapso webhook ──► POST /api/webhooks/kapso
  │  1. verifica X-Webhook-Signature (HMAC-SHA256 sobre el cuerpo crudo)
  │  2. oculta datos personales y enruta con Jev (ruta, fuentes, segundo mensaje)
  │  3. abre solo las herramientas que el turno necesita (Croma y MCP_SERVERS)
  │  4. consulta el modelo de Azure (hasta 5 pasos con herramientas)
  ▼
WhatsApp (Kapso Meta proxy) ──► respuesta del modelo
  └─ si el enrutador detecta una pantalla, un segundo mensaje con el enlace
```

Para los avisos proactivos (`HU-18`), el servidor activa o desactiva su preferencia desde la web
(`POST /api/avisos/preferencia`). El aviso (`textoDeAviso`) solo lleva el enlace a la práctica y
`AvisoPractica` descarta cualquier campo extra (regla 1).

## Contrato y utilidades

En `packages/domain/src/avisos.ts` y `packages/domain/src/asistente.ts`:

| Tipo                    | Para                                                            |
| ----------------------- | --------------------------------------------------------------- |
| `CambioPreferencia`     | El servidor activa o desactiva los avisos desde la web.         |
| `PreferenciaAvisos`     | El sí o no guardado, con fecha.                                 |
| `EstadoAviso`           | Lo que la web muestra al consultar un número.                   |
| `SolicitudAviso`        | El pedido interno de envío: número o BSUID y enlace.            |
| `AvisoEnviado`          | El recibo de WhatsApp (`wamid`).                                |
| `EventoMensajeRecibido` | El evento v2 de Kapso que trae el texto entrante.               |
| `PreguntaAsistente`     | Consulta directa al asistente por HTTP (`POST /api/asistente`). |
| `RespuestaAsistente`    | Texto generado y nombre del deployment de Azure Foundry.        |

En `packages/utils/src/avisos.ts`: `textoDeAviso`, `normalizarTelefono`, `esTelefonoValido` y
`telefonoParaMeta`.

## Rutas

| Método | Ruta                      | Quién la usa | Notas                                                                                                          |
| ------ | ------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/avisos/preferencia` | web          | Sin preferencia guardada no se envían recordatorios proactivos.                                                |
| `GET`  | `/api/avisos/:telefono`   | web          | `404` si el número nunca eligió.                                                                               |
| `POST` | `/api/avisos`             | servidor     | Exige `x-avisos-token` y un sí guardado. El sí se guarda por teléfono; un envío solo con BSUID responde `409`. |
| `POST` | `/api/webhooks/kapso`     | Kapso        | Verifica firma HMAC y responde con el asistente de Azure Foundry.                                              |
| `POST` | `/api/asistente`          | web / API    | Consulta al mismo servicio `Asistente` con Azure Foundry y MCPs.                                               |
| `GET`  | `/api/asistente/fuentes`  | admin        | Totales por base oficial y por herramienta; no guarda datos personales.                                        |

## Dónde ver qué pasó

| Pregunta                                     | Dónde                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ¿Llegó el mensaje y se respondió?            | Kapso → **WhatsApp → Messages** (entrante y saliente con su estado)                                    |
| ¿Kapso entregó el webhook? ¿Con qué código?  | Kapso → **Logs** (`search_logs`, fuente `webhook_delivery`) y `list_whatsapp_webhook_deliveries`       |
| ¿El worker llamó a Meta y con qué respuesta? | Kapso → **Logs** (fuente `external_api_log`): `200` enviado, `422` fuera de la ventana de 24 h         |
| ¿Qué hizo el Worker paso a paso?             | Cloudflare → Workers & Pages → `govtech-api-live-cokiin-…` → **Logs**, o `bunx wrangler tail <worker>` |
| ¿Qué respondió el modelo de Azure?           | `POST /api/asistente` con la misma pregunta, o los logs del Worker                                     |

El webhook registra por qué ignora un evento (otro número, mensaje sin texto, cuerpo inesperado o
remitente sin teléfono ni BSUID). Así los logs distinguen «no contestó» de «no llegó».

## Usuarios con nombre de usuario (BSUID)

WhatsApp ya tiene nombres de usuario. En esos casos Meta **no envía el teléfono** en el evento: manda
`phone_number: null` y un `business_scoped_user_id` (`CO.1743254147594953`). El contrato acepta ambos
campos como `null`, el webhook resuelve la identidad por BSUID y responde por BSUID con
`WhatsApp.enviarTexto`.

Los recordatorios proactivos siguen exigiendo un teléfono con preferencia guardada. Un envío solo
con BSUID se rechaza con `409` porque todavía no hay forma de registrar ese consentimiento.

## Configuración

En `.env` (nunca se sube):

```bash
KAPSO_API_BASE_URL=https://api.kapso.ai
KAPSO_API_KEY=...              # llave del proyecto en app.kapso.ai
KAPSO_PHONE_NUMBER_ID=1447526541786355
KAPSO_WEBHOOK_SECRET=...       # openssl rand -hex 32, el mismo que se registra en Kapso
KAPSO_TEMPLATE_RECORDATORIO=   # vacío mientras se envía texto dentro de la ventana de 24 h
AVISOS_TOKEN=...               # openssl rand -hex 32, para POST /api/avisos

AZURE_FOUNDRY_ENDPOINT=https://govtech-ai-foundry.services.ai.azure.com/openai/v1
AZURE_FOUNDRY_API_KEY=...      # llave del recurso en Azure AI Foundry
AZURE_FOUNDRY_DEPLOYMENT=asistente

TYPESAFE_API_KEY=...           # enrutador Jev (@effect/ai-typesafe)
CROMA_API_KEY=...              # bases oficiales de Croma en Code Mode
APP_WEB_URL=...                # enlaces de los mensajes de seguimiento

# Opcional: servidores MCP remotos (Streamable HTTP) expuestos como herramientas al modelo
MCP_SERVERS=[{"nombre":"cuidadores","url":"https://mcp.example/cuidadores","protocolo":"2025-11-25"}]
```

### Conexión de servidores MCP

`packages/asistente` usa el `McpClient` nativo de `effect/ai` (sin dependencias externas ni código
solo de Node, compatible con Bun y Cloudflare Workers). Cada entrada en `MCP_SERVERS` acepta:

- `nombre`: identificador del servidor (se usa como prefijo `<nombre>__` de sus herramientas).
- `url`: endpoint Streamable HTTP del servidor MCP.
- `protocolo`: `"2025-11-25"` (por defecto) o `"2026-07-28"`.
- `prefijo`: prefijo personalizado opcional para evitar colisiones entre servidores.
- `encabezados`: lista opcional `[{ "nombre": "Authorization", "valor": "Bearer ..." }]`.
- `timeoutMs`: tiempo máximo por descubrimiento o llamada (15 s por defecto).

Las conexiones viven en un `Scope` por turno y se cierran al responder. Si un servidor MCP no
responde, se registra un aviso y el modelo sigue con las demás herramientas.

Croma no va en `MCP_SERVERS`: se activa con `CROMA_API_KEY` y el modelo la ve como dos herramientas
(`croma_buscar` + `croma_ejecutar`). El detalle está en
[WhatsApp: asistente y avisos](whatsapp.md#croma-en-code-mode).

## Webhook en Kapso

El webhook es del número, no del proyecto, porque los eventos `whatsapp.message.*` solo se entregan
así. Con la CLI autenticada:

```bash
kapso whatsapp webhooks new \
  --phone-number-id 1447526541786355 \
  --url "https://<host-público>/api/webhooks/kapso" \
  --event whatsapp.message.received \
  --kind kapso --payload-version v2 --active \
  --secret-key "$KAPSO_WEBHOOK_SECRET"
```

La firma llega en `X-Webhook-Signature` y se verifica con `crypto.subtle` sobre los bytes crudos,
antes de decodificar el JSON. Un webhook con firma inválida responde `401` y no procesa nada.

## Pruebas

- `packages/domain`: esquemas, teléfono E.164 y descarte de campos extra.
- `packages/utils`: texto del aviso y normalización del número.
- `packages/asistente`: lectura de `MCP_SERVERS`, error `AsistenteNoConfigurado`, ocultamiento de
  PII antes de llegar al modelo, ciclo agéntico de herramientas, enrutador Jev, Croma en Code Mode
  y conteo por base oficial.
- `packages/whatsapp`: firma inválida (`401`), respuesta con el asistente de IA para teléfono y
  BSUID, segundo mensaje de seguimiento y descarte de otros eventos y números.
- `apps/api`: opt-in, `404`, envío sin permiso (`409`), token inválido (`401`), `/api/asistente`,
  `/api/asistente/fuentes` y `/api/webhooks/kapso` de punta a punta.

## Límites conocidos

- La preferencia de avisos vive en Cloudflare KV (eventualmente consistente hasta 60 segundos entre
  regiones).
- Todavía no hay servidores MCP de conocimiento conectados en `MCP_SERVERS`; mientras el corpus no
  esté expuesto como herramienta MCP, el asistente responde con el modelo de Azure y avisa cuando no
  tiene fuente oficial ([hueco de datos](whatsapp.md#hueco-datos-de-cuidadores-de-la-confianza)).
- No hay historial multi-turno persistido por usuario todavía; cada mensaje entrante se responde en
  un turno independiente sin guardar el texto.
- La baja se hace desde la preferencia en la web. El chat no interpreta palabras como «SALIR»: cada
  texto va al asistente.
- El servidor de prueba debe escribir primero al número de Kapso para abrir la ventana de 24 horas
  mientras la plantilla siga en revisión.
