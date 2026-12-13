import { AvisoNoConfigurado, AvisoNoEnviado } from "@govtech/domain/avisos";
import { telefonoParaMeta, textoDeAviso, textoDeBaja } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { AvisoConfig } from "./config.ts";

const RespuestaEnvio = Schema.Struct({
  messages: Schema.Array(Schema.Struct({ id: Schema.String })),
});

type MensajeSaliente =
  | {
      readonly messaging_product: "whatsapp";
      readonly to: string;
      readonly type: "text";
      readonly text: { readonly body: string; readonly preview_url: boolean };
    }
  | {
      readonly messaging_product: "whatsapp";
      readonly to: string;
      readonly type: "template";
      readonly template: {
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
      };
    };

export interface MensajeriaWhatsApp {
  /** Sends the practice link as a template when Meta requires it, otherwise as text. */
  readonly enviarRecordatorio: (
    telefono: string,
    enlace: string,
  ) => Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado>;
  readonly enviarConfirmacionDeBaja: (
    telefono: string,
  ) => Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado>;
}

export class WhatsApp extends Context.Service<WhatsApp, MensajeriaWhatsApp>()(
  "@govtech/api/WhatsApp",
) {}

function requerir(
  valor: string | undefined,
  nombre: string,
): Effect.Effect<string, AvisoNoConfigurado> {
  return valor === undefined
    ? Effect.fail(new AvisoNoConfigurado({ motivo: `Falta configurar ${nombre}.` }))
    : Effect.succeed(valor);
}

function mensajeDeTexto(to: string, body: string): MensajeSaliente {
  return { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: true } };
}

function mensajeDePlantilla(to: string, plantilla: string, enlace: string): MensajeSaliente {
  return {
    messaging_product: "whatsapp",
    to,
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
 * Sends through the Kapso Meta proxy. The access token never leaves this layer and Meta error
 * bodies are trimmed before they reach a typed error.
 */
export const WhatsAppLive = Layer.effect(
  WhatsApp,
  Effect.gen(function* () {
    const config = yield* AvisoConfig;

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
      enviarRecordatorio: (telefono, enlace) =>
        enviar(
          config.kapsoTemplate === undefined
            ? mensajeDeTexto(telefonoParaMeta(telefono), textoDeAviso(enlace))
            : mensajeDePlantilla(telefonoParaMeta(telefono), config.kapsoTemplate, enlace),
        ),
      enviarConfirmacionDeBaja: (telefono) =>
        enviar(mensajeDeTexto(telefonoParaMeta(telefono), textoDeBaja())),
    };
  }),
);
