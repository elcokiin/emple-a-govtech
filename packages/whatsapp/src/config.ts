import * as Context from "effect/Context";
import * as Layer from "effect/Layer";

/**
 * Everything the WhatsApp channel needs from the environment. Values stay undefined when the
 * deployment did not configure them; handlers surface that as `AvisoNoConfigurado`.
 */
export interface ConfiguracionWhatsApp {
  readonly kapsoBaseUrl: string;
  readonly kapsoApiKey: string | undefined;
  readonly kapsoPhoneNumberId: string | undefined;
  readonly kapsoWebhookSecret: string | undefined;
  readonly kapsoTemplate: string | undefined;
  readonly avisosToken: string | undefined;
  readonly appWebUrl?: string | undefined;
}

export class WhatsAppConfig extends Context.Service<WhatsAppConfig, ConfiguracionWhatsApp>()(
  "@govtech/whatsapp/WhatsAppConfig",
) {}

function texto(value: string | undefined): string | undefined {
  const limpio = value?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
}

function sinBarraFinal(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

/** Reads the WhatsApp channel configuration from any environment map (Bun, Worker, test). */
export function leerConfiguracionWhatsApp(
  env: Record<string, string | undefined>,
): ConfiguracionWhatsApp {
  const webUrl = texto(env.APP_WEB_URL);
  return {
    kapsoBaseUrl: sinBarraFinal(texto(env.KAPSO_API_BASE_URL) ?? "https://api.kapso.ai"),
    kapsoApiKey: texto(env.KAPSO_API_KEY),
    kapsoPhoneNumberId: texto(env.KAPSO_PHONE_NUMBER_ID),
    kapsoWebhookSecret: texto(env.KAPSO_WEBHOOK_SECRET),
    kapsoTemplate: texto(env.KAPSO_TEMPLATE_RECORDATORIO),
    avisosToken: texto(env.AVISOS_TOKEN),
    appWebUrl: webUrl === undefined ? undefined : sinBarraFinal(webUrl),
  };
}

export const WhatsAppConfigLive = Layer.sync(WhatsAppConfig, () =>
  leerConfiguracionWhatsApp(process.env),
);
