import * as Context from "effect/Context";
import * as Layer from "effect/Layer";

/**
 * Where the assistant sends its questions. The key never reaches the browser: it is read
 * here, on the server, and the web app only talks to this API.
 */
export interface ConfiguracionAsistente {
  readonly endpoint: string;
  readonly apiKey: string | undefined;
  readonly deployment: string;
}

export class AsistenteConfig extends Context.Service<AsistenteConfig, ConfiguracionAsistente>()(
  "@govtech/api/AsistenteConfig",
) {}

const ENDPOINT_POR_DEFECTO = "https://govtech-ai-foundry.services.ai.azure.com/openai/v1";
const DEPLOYMENT_POR_DEFECTO = "asistente";

function texto(value: string | undefined): string | undefined {
  const limpio = value?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
}

function sinBarraFinal(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

/** Reads the model configuration from any environment map (Bun, Worker, test). */
export function leerConfiguracionAsistente(
  env: Record<string, string | undefined>,
): ConfiguracionAsistente {
  return {
    endpoint: sinBarraFinal(texto(env.AZURE_FOUNDRY_ENDPOINT) ?? ENDPOINT_POR_DEFECTO),
    apiKey: texto(env.AZURE_FOUNDRY_API_KEY),
    deployment: texto(env.AZURE_FOUNDRY_DEPLOYMENT) ?? DEPLOYMENT_POR_DEFECTO,
  };
}

export const AsistenteConfigLive = Layer.sync(AsistenteConfig, () =>
  leerConfiguracionAsistente(process.env),
);
