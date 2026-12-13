import { Asistente } from "@govtech/asistente";
import type { AsistenteNoConfigurado, AsistenteNoRespondio } from "@govtech/domain/asistente";
import {
  AvisoNoConfigurado,
  type AvisoNoEnviado,
  EventoMensajeRecibido,
  FirmaInvalida,
} from "@govtech/domain/avisos";
import { esTelefonoValido, normalizarTelefono } from "@govtech/utils";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { WhatsApp } from "./cliente.ts";
import { WhatsAppConfig } from "./config.ts";
import { verificarFirma } from "./firma.ts";

export interface EntradaWebhookKapso {
  readonly cuerpo: string;
  readonly firma: string | undefined;
  readonly evento: string | undefined;
}

export type ErrorWebhookKapso =
  | FirmaInvalida
  | AvisoNoConfigurado
  | AvisoNoEnviado
  | AsistenteNoConfigurado
  | AsistenteNoRespondio;

/**
 * Verifies a signed Kapso v2 webhook event, routes inbound text messages to the
 * channel-agnostic `Asistente` (Azure AI Foundry + configured MCP tools), and sends
 * the generated reply back over WhatsApp.
 *
 * Every skipped event is logged with its reason so a silent `200` is diagnosable
 * from the Worker logs.
 */
export function procesarWebhookKapso(
  entrada: EntradaWebhookKapso,
): Effect.Effect<
  { readonly ok: boolean },
  ErrorWebhookKapso,
  WhatsAppConfig | WhatsApp | Asistente
> {
  return Effect.gen(function* () {
    const config = yield* WhatsAppConfig;
    const secreto = config.kapsoWebhookSecret;

    if (secreto === undefined) {
      return yield* Effect.fail(
        new AvisoNoConfigurado({ motivo: "Falta configurar KAPSO_WEBHOOK_SECRET." }),
      );
    }

    const firmaValida =
      entrada.firma === undefined
        ? false
        : yield* verificarFirma(secreto, entrada.cuerpo, entrada.firma);

    if (!firmaValida) {
      return yield* Effect.fail(new FirmaInvalida({ motivo: "Firma del webhook inválida." }));
    }

    if (entrada.evento !== "whatsapp.message.received") {
      yield* Effect.logDebug(`Webhook ignorado: evento '${entrada.evento ?? "sin header"}'.`);
      return { ok: true };
    }

    const decodificado = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(EventoMensajeRecibido),
    )(entrada.cuerpo).pipe(Effect.option);

    if (Option.isNone(decodificado)) {
      yield* Effect.logWarning("Webhook con cuerpo inesperado; se ignora.");
      return { ok: true };
    }

    const evento = decodificado.value;
    if (
      config.kapsoPhoneNumberId !== undefined &&
      evento.conversation.phone_number_id !== config.kapsoPhoneNumberId
    ) {
      yield* Effect.logDebug(`Webhook de otro número: '${evento.conversation.phone_number_id}'.`);
      return { ok: true };
    }

    const texto = evento.message.text?.body.trim();
    if (evento.message.type !== "text" || texto === undefined || texto === "") {
      yield* Effect.logDebug(`Mensaje sin texto (tipo '${evento.message.type}').`);
      return { ok: true };
    }

    const bsuid = evento.conversation.business_scoped_user_id ?? undefined;
    const crudo = evento.conversation.phone_number?.trim();
    const telefono =
      crudo === undefined || crudo === ""
        ? undefined
        : normalizarTelefono(crudo.startsWith("+") ? crudo : `+${crudo}`);
    const telefonoValido = telefono !== undefined && esTelefonoValido(telefono);

    if (bsuid === undefined && !telefonoValido) {
      yield* Effect.logWarning("Mensaje sin teléfono ni BSUID: no se puede responder.");
      return { ok: true };
    }

    const destinatario = {
      telefono: telefonoValido ? telefono : undefined,
      bsuid,
    };

    const asistente = yield* Asistente;
    const resultado = yield* asistente.responderConRuta(texto);

    const whatsapp = yield* WhatsApp;
    yield* whatsapp.enviarTexto(destinatario, resultado.respuesta);
    if (resultado.mensajeSeguimiento !== undefined) {
      yield* whatsapp
        .enviarTexto(destinatario, resultado.mensajeSeguimiento)
        .pipe(
          Effect.catch((error) =>
            Effect.logWarning(
              `La respuesta principal se envió, pero el mensaje de seguimiento falló: ${String(error)}`,
            ),
          ),
        );
    }

    return { ok: true };
  });
}
