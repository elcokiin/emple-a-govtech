import { AvisoNoConfigurado, AvisoNoEnviado } from "@govtech/domain/avisos";
import { telefonoParaMeta, textoDeAviso } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { WhatsAppConfig } from "./config.ts";

const RespuestaEnvio = Schema.Struct({
  messages: Schema.Array(Schema.Struct({ id: Schema.String })),
});

/** A person can be addressed by phone number or by business-scoped user ID (BSUID). */
export interface DestinatarioWhatsApp {
  readonly telefono?: string | undefined;
  readonly bsuid?: string | undefined;
}

/** Quick-reply button rendered inside a 24-hour WhatsApp session window. */
export interface BotonWhatsApp {
  readonly id: string;
  readonly titulo: string;
}

interface MensajeSaliente {
  readonly messaging_product: "whatsapp";
  readonly type: "text" | "template" | "interactive";
  readonly to?: string | undefined;
  readonly recipient?: string | undefined;
  readonly recipient_type?: "individual" | undefined;
  readonly text?: { readonly body: string; readonly preview_url: boolean } | undefined;
  readonly interactive?:
    | {
        readonly type: "button";
        readonly body: { readonly text: string };
        readonly action: {
          readonly buttons: ReadonlyArray<{
            readonly type: "reply";
            readonly reply: { readonly id: string; readonly title: string };
          }>;
        };
      }
    | undefined;
  readonly template?:
    | {
        readonly name: string;
        readonly language: { readonly code: string };
        readonly components: ReadonlyArray<{
          readonly type: "body";
          readonly parameters: ReadonlyArray<{
            readonly type: "text";
            readonly parameter_name: string;
            readonly text: string;
          }>;
        }>;
      }
    | undefined;
}

/**
 * Provider-agnostic WhatsApp transport contract. Kapso implements it today; swapping to
 * Azure Communication Services only replaces this Layer.
 */
export interface MensajeriaWhatsApp {
  /** Sends the practice link as a template when Meta requires it, otherwise as text. */
  readonly enviarRecordatorio: (
    destinatario: DestinatarioWhatsApp,
    enlace: string,
  ) => Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado>;
  /** Sends a free-text reply inside the active 24-hour conversation window. */
  readonly enviarTexto: (
    destinatario: DestinatarioWhatsApp,
    cuerpo: string,
  ) => Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado>;
  /** Sends interactive quick-reply buttons inside the active 24-hour window (optional for mocks). */
  readonly enviarBotones?: (
    destinatario: DestinatarioWhatsApp,
    cuerpo: string,
    botones: ReadonlyArray<BotonWhatsApp>,
  ) => Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado>;
}

export class WhatsApp extends Context.Service<WhatsApp, MensajeriaWhatsApp>()(
  "@govtech/whatsapp/WhatsApp",
) {}

function requerir(
  valor: string | undefined,
  nombre: string,
): Effect.Effect<string, AvisoNoConfigurado> {
  return valor === undefined
    ? Effect.fail(new AvisoNoConfigurado({ motivo: `Falta configurar ${nombre}.` }))
    : Effect.succeed(valor);
}

function direccion(
  destinatario: DestinatarioWhatsApp,
): Pick<MensajeSaliente, "to" | "recipient" | "recipient_type"> {
  if (destinatario.bsuid !== undefined) {
    return { recipient: destinatario.bsuid, recipient_type: "individual" };
  }
  if (destinatario.telefono !== undefined) {
    return { to: telefonoParaMeta(destinatario.telefono) };
  }
  return {};
}

function mensajeDeTexto(destinatario: DestinatarioWhatsApp, body: string): MensajeSaliente {
  return {
    messaging_product: "whatsapp",
    ...direccion(destinatario),
    type: "text",
    text: { body, preview_url: true },
  };
}

function mensajeDeBotones(
  destinatario: DestinatarioWhatsApp,
  cuerpo: string,
  botones: ReadonlyArray<BotonWhatsApp>,
): MensajeSaliente {
  return {
    messaging_product: "whatsapp",
    ...direccion(destinatario),
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: cuerpo },
      action: {
        buttons: botones.map((boton) => ({
          type: "reply",
          reply: { id: boton.id, title: boton.titulo },
        })),
      },
    },
  };
}

function mensajeDePlantilla(
  destinatario: DestinatarioWhatsApp,
  plantilla: string,
  enlace: string,
): MensajeSaliente {
  return {
    messaging_product: "whatsapp",
    ...direccion(destinatario),
    type: "template",
    template: {
      name: plantilla,
      language: { code: "es" },
      components: [
        {
          type: "body",
          parameters: [{ type: "text", parameter_name: "enlace", text: enlace }],
        },
      ],
    },
  };
}

/**
 * Sends through the Kapso Meta proxy. The API key stays in this layer and Meta error
 * bodies are trimmed before they reach a typed error.
 */
export const WhatsAppLive = Layer.effect(
  WhatsApp,
  Effect.gen(function* () {
    const config = yield* WhatsAppConfig;

    const enviar = (
      payload: MensajeSaliente,
    ): Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado> =>
      Effect.gen(function* () {
        const apiKey = yield* requerir(config.kapsoApiKey, "KAPSO_API_KEY");
        const phoneNumberId = yield* requerir(config.kapsoPhoneNumberId, "KAPSO_PHONE_NUMBER_ID");

        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${config.kapsoBaseUrl}/meta/whatsapp/v24.0/${phoneNumberId}/messages`, {
              method: "POST",
              headers: { "content-type": "application/json", "x-api-key": apiKey },
              body: JSON.stringify(payload),
            }),
          catch: (cause) =>
            new AvisoNoEnviado({ motivo: `No se pudo llegar a Kapso: ${String(cause)}` }),
        });

        if (!response.ok) {
          const detalle = yield* Effect.tryPromise({
            try: () => response.text(),
            catch: () => new Error("Sin detalle"),
          }).pipe(Effect.orElseSucceed(() => ""));
          return yield* Effect.fail(
            new AvisoNoEnviado({
              motivo: `Kapso respondió ${response.status}: ${detalle.slice(0, 300)}`,
            }),
          );
        }

        const texto = yield* Effect.tryPromise({
          try: () => response.text(),
          catch: (cause) => new AvisoNoEnviado({ motivo: `Respuesta ilegible: ${String(cause)}` }),
        });
        const decodificado = yield* Schema.decodeUnknownEffect(
          Schema.fromJsonString(RespuestaEnvio),
        )(texto).pipe(
          Effect.catchTag("SchemaError", () =>
            Effect.fail(new AvisoNoEnviado({ motivo: "Kapso devolvió un recibo inesperado." })),
          ),
        );

        const [primero] = decodificado.messages;
        return primero === undefined
          ? yield* Effect.fail(
              new AvisoNoEnviado({ motivo: "Kapso no devolvió un identificador." }),
            )
          : primero.id;
      });

    return {
      enviarRecordatorio: (destinatario, enlace) =>
        enviar(
          config.kapsoTemplate === undefined
            ? mensajeDeTexto(destinatario, textoDeAviso(enlace))
            : mensajeDePlantilla(destinatario, config.kapsoTemplate, enlace),
        ),
      enviarTexto: (destinatario, cuerpo) => enviar(mensajeDeTexto(destinatario, cuerpo)),
      enviarBotones: (destinatario, cuerpo, botones) =>
        enviar(mensajeDeBotones(destinatario, cuerpo, botones)),
    };
  }),
);
