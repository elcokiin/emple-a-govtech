import * as Context from "effect/Context";
import * as Layer from "effect/Layer";

/**
 * Everything the reminder path needs from the environment. Values stay undefined when the
 * deployment did not configure them; the handlers turn that into `AvisoNoConfigurado`.
 */
export interface ConfiguracionAvisos {
  readonly kapsoBaseUrl: string;
  readonly kapsoApiKey: string | undefined;
  readonly kapsoPhoneNumberId: string | undefined;
  readonly kapsoWebhookSecret: string | undefined;
  readonly kapsoTemplate: string | undefined;
  readonly avisosToken: string | undefined;
  readonly practicaUrl: string | undefined;
}

export class AvisoConfig extends Context.Service<AvisoConfig, ConfiguracionAvisos>()(
  "@govtech/api/AvisoConfig",
) {}

const SIN_VALOR = "";

function texto(value: string | undefined): string | undefined {
  const limpio = value?.trim();
  return limpio === undefined || limpio === SIN_VALOR ? undefined : limpio;
}

function sinBarraFinal(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

/** Reads the reminder configuration from any environment map (Bun, Worker, test). */
export function leerConfiguracion(env: Record<string, string | undefined>): ConfiguracionAvisos {
  return {
    kapsoBaseUrl: sinBarraFinal(texto(env.KAPSO_API_BASE_URL) ?? "https://api.kapso.ai"),
    kapsoApiKey: texto(env.KAPSO_API_KEY),
    kapsoPhoneNumberId: texto(env.KAPSO_PHONE_NUMBER_ID),
    kapsoWebhookSecret: texto(env.KAPSO_WEBHOOK_SECRET),
    kapsoTemplate: texto(env.KAPSO_TEMPLATE_RECORDATORIO),
    avisosToken: texto(env.AVISOS_TOKEN),
    practicaUrl: texto(env.PRACTICA_URL),
  };
}

export const AvisoConfigLive = Layer.sync(AvisoConfig, () => leerConfiguracion(process.env));
