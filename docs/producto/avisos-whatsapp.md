# Avisos por WhatsApp con Kapso

Cubre solo [HU-18](../backlog/historias.md). WhatsApp avisa y la web entrena: el servidor recibe un
mensaje corto con el enlace a su práctica y puede pedir la baja con una palabra.

> El alcance completo del canal, incluido el asistente que responde consultas con fuente, está en
> [WhatsApp: asistente y avisos](whatsapp.md). Este documento describe únicamente la parte construida.

**Estado:** desplegada en Cloudflare y probada de punta a punta con el webhook de Kapso. Falta la
aprobación de la plantilla por Meta y confirmar el aviso real al servidor de prueba.

## URLs de la demo

| Parte   | URL                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------- |
| API     | `https://govtech-api-live-cokiin-g5m3jtjmv53wpxcx.tenjodiego961.workers.dev`                    |
| Web     | `https://govtech-web-live-cokiin-2vcne7dudeix4h2x.tenjodiego961.workers.dev`                    |
| Webhook | `https://govtech-api-live-cokiin-g5m3jtjmv53wpxcx.tenjodiego961.workers.dev/api/webhooks/kapso` |

## Cómo funciona

```text
servidor (web)
  │  POST /api/avisos/preferencia  {telefono, acepta}
  ▼
apps/api  ── guarda la preferencia (memoria del proceso)
  │
  │  POST /api/avisos  {telefono, enlace}   (solo el servidor, con X-Avisos-Token)
  ▼
Kapso Meta proxy ──► WhatsApp ──► servidor: mensaje con enlace

servidor responde "SALIR"
  ▼
WhatsApp ──► webhook de Kapso ──► POST /api/webhooks/kapso
  │  verifica X-Webhook-Signature (HMAC-SHA256 sobre el cuerpo crudo)
  ▼
apps/api  ── apaga los avisos y confirma la baja

Cualquier otro mensaje entrante ("Hola", una duda) recibe el enlace de la práctica con
`textoDeAviso(PRACTICA_URL)`. Si la persona ya pidió la baja, no recibe nada. Este comportamiento es
el actual; el asistente de [whatsapp.md](whatsapp.md) lo reemplaza cuando exista la base consultable.
```

El mensaje no lleva puntaje, feedback ni detalles de la práctica: `textoDeAviso` solo recibe el
enlace y `AvisoPractica` descarta cualquier campo extra (regla 1).

## Contrato

En `packages/domain/src/avisos.ts`:

| Tipo                    | Para                                                    |
| ----------------------- | ------------------------------------------------------- |
| `CambioPreferencia`     | El servidor activa o desactiva los avisos de su número. |
| `PreferenciaAvisos`     | El sí o no guardado, con fecha.                         |
| `EstadoAviso`           | Lo que la web muestra al consultar un número.           |
| `SolicitudAviso`        | El pedido interno de envío: número y enlace.            |
| `AvisoEnviado`          | El recibo de WhatsApp (`wamid`).                        |
| `EventoMensajeRecibido` | El evento v2 de Kapso que trae el texto entrante.       |

En `packages/utils/src/avisos.ts`: `textoDeAviso`, `textoDeBaja`, `esPedidoDeBaja`,
`normalizarTelefono`, `esTelefonoValido` y `telefonoParaMeta`.

## Rutas

| Método | Ruta                      | Quién la usa      | Notas                                                                 |
| ------ | ------------------------- | ----------------- | --------------------------------------------------------------------- |
| `POST` | `/api/avisos/preferencia` | web               | Sin preferencia guardada no se envía nada.                            |
| `GET`  | `/api/avisos/:telefono`   | web               | `404` si el número nunca eligió.                                      |
| `POST` | `/api/avisos`             | servidor / script | Exige `x-avisos-token` y un sí guardado. Acepta `telefono` o `bsuid`. |
| `POST` | `/api/webhooks/kapso`     | Kapso             | Verifica la firma antes de leer el cuerpo.                            |

## Usuarios con nombre de usuario (BSUID)

WhatsApp ya tiene nombres de usuario. En esos casos Meta **no envía el teléfono** en el evento; manda
un `business_scoped_user_id` (`CO.1743254147594953`) y el teléfono queda en `null`. Por eso:

- El webhook acepta eventos con solo BSUID, guarda la baja bajo ese identificador y responde por
  BSUID.
- `SolicitudAviso` acepta `telefono` o `bsuid`. El script también:

  ```bash
  bun run aviso +573197293579
  bun run aviso CO.1743254147594953
  ```

- La web sigue haciendo opt-in por teléfono. Para un usuario que solo existe como BSUID hace falta
  vincularlo: que escriba una vez al número de la demo y guardar el BSUID que llega en el webhook.
  La plantilla aprobada por Meta es la otra vía para iniciar la conversación sin ese paso.

## Configuración

En `.env` (nunca se sube):

```bash
KAPSO_API_BASE_URL=https://api.kapso.ai
KAPSO_API_KEY=...              # llave del proyecto en app.kapso.ai
KAPSO_PHONE_NUMBER_ID=1447526541786355
KAPSO_WEBHOOK_SECRET=...       # openssl rand -hex 32, el mismo que se registra en Kapso
KAPSO_TEMPLATE_RECORDATORIO=   # vacío mientras se envía texto dentro de la ventana de 24 h
AVISOS_TOKEN=...               # openssl rand -hex 32, para POST /api/avisos
PRACTICA_URL=http://localhost:3000/practica
```

`KAPSO_TEMPLATE_RECORDATORIO` vacío envía texto libre. Meta solo lo permite dentro de las 24 horas
después del último mensaje del servidor. Fuera de esa ventana hay que usar la plantilla
`recordatorio_practica` (`docs/producto/plantilla-recordatorio.json`), que está en revisión.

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

## Demo local

```bash
bun run dev            # API en 3001, web en 3000
# En la web: escribe el número, activa "Quiero recibir avisos" y guarda.
bun run aviso +573001234567
```

El número debe haber escrito al número de Kapso en las últimas 24 horas. Luego responde `SALIR` y el
webhook apaga los avisos.

En la demo publicada, el mismo flujo usa
`https://govtech-web-live-cokiin-2vcne7dudeix4h2x.tenjodiego961.workers.dev`. Para enviar el aviso:

```bash
AVISOS_TOKEN=... bun run aviso +573197293579
```

Para probar el webhook sin Kapso, firmar el cuerpo con el mismo secreto y enviarlo a
`/api/webhooks/kapso` con `x-webhook-event: whatsapp.message.received`.

## Pruebas

- `packages/domain`: esquemas, teléfono E.164 y descarte de campos extra.
- `packages/utils`: texto del aviso, palabras de baja y normalización del número.
- `apps/api/test/avisos.test.ts`: opt-in, `404`, envío sin permiso (`409`), token inválido (`401`),
  firma inválida (`401`), `SALIR` guarda la baja y confirma, y los eventos de otro número se ignoran.

## Límites conocidos

- La preferencia vive en Cloudflare KV. Es durable entre instancias, pero KV es eventualmente
  consistente: una lectura justo después de escribir puede tardar hasta 60 segundos en otros
  lugares del mundo. En la demo, el mismo equipo suele pegarle al mismo centro de datos.
- No hay autenticación de personas en el producto todavía; `AVISOS_TOKEN` protege el envío interno.
- No hay vinculación de identidad todavía. El asistente ([HU-21](../backlog/historias.md)) la
  necesita para guardar un historial privado y para responder con continuidad.
- El canal no responde consultas: solo devuelve el enlace. El asistente con fuente depende del
  [hueco de datos](whatsapp.md#hueco-datos-de-cuidadores-de-la-confianza).
- No se aplica todavía el máximo de un aviso al día ni el horario laboral.
- La respuesta abierta de un ciudadano nunca se guarda; solo se lee para detectar la baja.
- Cada mensaje entrante recibe el enlace (sin límite de frecuencia todavía). Antes de producción
  conviene un enfriamiento por conversación para no repetir el enlace si la persona escribe mucho.
- El servidor de prueba debe escribir primero al número de Kapso para abrir la ventana de 24 horas
  mientras la plantilla siga en revisión.
- Un usuario con nombre de usuario de WhatsApp solo se identifica por BSUID. La web recoge el
  teléfono, así que falta el paso de vinculación (escribir una vez al número) o usar la plantilla.
