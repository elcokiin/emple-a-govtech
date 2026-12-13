import * as HttpApi from "effect/http-api/HttpApi";
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint";
import * as HttpApiGroup from "effect/http-api/HttpApiGroup";
import * as Schema from "effect/Schema";
import {
  AccesoDenegado,
  AvisoEnviado,
  AvisoNoConfigurado,
  AvisoNoEnviado,
  AvisoSinPermiso,
  CambioPreferencia,
  DestinatarioInvalido,
  EstadoAviso,
  FirmaInvalida,
  PreferenciaAvisos,
  PreferenciaNoEncontrada,
  SolicitudAviso,
  Telefono,
} from "./avisos.ts";
import { Health, Hello } from "./hello.ts";
import { ProtocoloDesconocido, SolicitudResultado } from "./resultado.ts";
import { Resultado } from "@govtech/juez";
import {
  CierreCopiloto,
  RespuestaChatCopiloto,
  RespuestaCierre,
  RespuestaCopiloto,
  SolicitudChatCopiloto,
  SolicitudCopiloto,
} from "./copiloto.ts";
import {
  AsistenteNoConfigurado,
  AsistenteNoRespondio,
  EstadisticasFuentesAsistente,
  PreguntaAsistente,
  RespuestaAsistente,
} from "./asistente.ts";
import {
  ASISTENTE_FUENTES_PATH,
  ASISTENTE_PATH,
  API_PREFIX,
  AVISOS_ESTADO_PATH,
  AVISOS_PATH,
  AVISOS_PREFERENCIA_PATH,
  COPILOTO_CHAT_PATH,
  COPILOTO_CIERRE_PATH,
  COPILOTO_PATH,
  HEALTH_PATH,
  HELLO_PATH,
  KAPSO_WEBHOOK_PATH,
  RESULTADO_PATH,
} from "./routes.ts";

const hello = HttpApiEndpoint.get("hello", HELLO_PATH, { success: Hello });
const health = HttpApiEndpoint.get("health", HEALTH_PATH, { success: Health });

/** HTTP surface shared by the API server and its clients. */
export class SystemGroup extends HttpApiGroup.make("System")
  .add(hello)
  .add(health)
  .prefix(API_PREFIX) {}

const preferencia = HttpApiEndpoint.post("preferencia", AVISOS_PREFERENCIA_PATH, {
  payload: CambioPreferencia,
  success: PreferenciaAvisos,
});
const estado = HttpApiEndpoint.get("estado", AVISOS_ESTADO_PATH, {
  params: { telefono: Telefono },
  success: EstadoAviso,
  error: PreferenciaNoEncontrada,
});
const enviarAviso = HttpApiEndpoint.post("enviarAviso", AVISOS_PATH, {
  payload: SolicitudAviso,
  success: AvisoEnviado,
  error: [
    AccesoDenegado,
    DestinatarioInvalido,
    AvisoSinPermiso,
    AvisoNoConfigurado,
    AvisoNoEnviado,
  ],
});
const kapsoWebhook = HttpApiEndpoint.post("kapsoWebhook", KAPSO_WEBHOOK_PATH, {
  success: Schema.Struct({ ok: Schema.Boolean }),
  error: [
    FirmaInvalida,
    AvisoNoConfigurado,
    AvisoNoEnviado,
    AsistenteNoConfigurado,
    AsistenteNoRespondio,
  ],
});

/** WhatsApp reminders: opt in, ask for the stored state, send, and receive Kapso events. */
export class AvisosGroup extends HttpApiGroup.make("Avisos")
  .add(preferencia)
  .add(estado)
  .add(enviarAviso)
  .add(kapsoWebhook)
  .prefix(API_PREFIX) {}

const preguntar = HttpApiEndpoint.post("preguntar", ASISTENTE_PATH, {
  payload: PreguntaAsistente,
  success: RespuestaAsistente,
  error: [AsistenteNoConfigurado, AsistenteNoRespondio],
});

const estadisticasFuentes = HttpApiEndpoint.get("estadisticasFuentes", ASISTENTE_FUENTES_PATH, {
  success: EstadisticasFuentesAsistente,
});

/** The assistant answers with the deployed model; the key stays on the server. */
export class AsistenteGroup extends HttpApiGroup.make("Asistente")
  .add(preguntar)
  .add(estadisticasFuentes)
  .prefix(API_PREFIX) {}

const calcularResultado = HttpApiEndpoint.post("calcularResultado", RESULTADO_PATH, {
  payload: SolicitudResultado,
  success: Resultado,
  error: ProtocoloDesconocido,
});

/** The result screen model for the servant. It never carries notes, question codes or probabilities. */
export class ResultadoGroup extends HttpApiGroup.make("Resultado")
  .add(calcularResultado)
  .prefix(API_PREFIX) {}

const pedirGuia = HttpApiEndpoint.post("pedirGuia", COPILOTO_PATH, {
  payload: SolicitudCopiloto,
  success: RespuestaCopiloto,
});

const cerrarCopiloto = HttpApiEndpoint.post("cerrarCopiloto", COPILOTO_CIERRE_PATH, {
  payload: CierreCopiloto,
  success: RespuestaCierre,
});

const preguntarCopiloto = HttpApiEndpoint.post("preguntarCopiloto", COPILOTO_CHAT_PATH, {
  payload: SolicitudChatCopiloto,
  success: RespuestaChatCopiloto,
});

/** Live copilot for the servant: deterministic, sourced from the Manual, works without any model key. */
export class CopilotoGroup extends HttpApiGroup.make("Copiloto")
  .add(pedirGuia)
  .add(cerrarCopiloto)
  .add(preguntarCopiloto)
  .prefix(API_PREFIX) {}

/** Root API description. Import this instead of duplicating URLs and schemas. */
export class GovtechApi extends HttpApi.make("GovtechApi")
  .add(SystemGroup)
  .add(AvisosGroup)
  .add(AsistenteGroup)
  .add(ResultadoGroup)
  .add(CopilotoGroup) {}
