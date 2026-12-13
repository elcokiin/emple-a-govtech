import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

/** Supported Streamable HTTP MCP protocol revisions for remote tool servers. */
export const ProtocoloMcp = Schema.Literals(["2025-11-25", "2026-07-28"]);
export type ProtocoloMcp = typeof ProtocoloMcp.Type;

/** One HTTP header attached when calling a remote MCP server (e.g. Authorization). */
export class EncabezadoMcp extends Schema.Class<EncabezadoMcp>("EncabezadoMcp")({
  nombre: Schema.NonEmptyString,
  valor: Schema.String,
}) {}

/** Connection descriptor for one remote Streamable HTTP MCP server. */
export class McpServidorConfig extends Schema.Class<McpServidorConfig>("McpServidorConfig")({
  nombre: Schema.NonEmptyString,
  url: Schema.NonEmptyString,
  protocolo: Schema.optional(ProtocoloMcp),
  prefijo: Schema.optional(Schema.NonEmptyString),
  encabezados: Schema.optional(Schema.Array(EncabezadoMcp)),
  timeoutMs: Schema.optional(Schema.Finite),
}) {}

/** Organization-scoped Croma MCP connection exposed via Code Mode (`croma_buscar` + `croma_ejecutar`). */
export interface ConfiguracionCroma {
  readonly url: string;
  readonly apiKey: string;
  readonly protocolo: ProtocoloMcp;
  readonly timeoutMs: number;
}

/** TypeSafe AI (Jev System One) decision router configuration. */
export interface ConfiguracionTypeSafe {
  readonly apiKey: string;
  readonly apiUrl: string | undefined;
  readonly modelo: string;
  readonly timeoutMs: number;
}

/** Anthropic Messages API configuration (used as primary LLM when configured, with Azure fallback). */
export interface ConfiguracionAnthropic {
  readonly apiKey: string;
  readonly apiUrl: string;
  readonly modelo: string;
  readonly timeoutMs: number;
}

const ListaMcpServidores = Schema.fromJsonString(Schema.Array(McpServidorConfig));

/**
 * Where the assistant sends its questions, which Jev decision model routes them,
 * which MCP servers it can query, and the public web URL used for deep-linked follow-ups.
 * Keys stay on the server; the browser never sees them.
 */
export interface ConfiguracionAsistente {
  readonly endpoint: string;
  readonly apiKey: string | undefined;
  readonly deployment: string;
  readonly anthropic?: ConfiguracionAnthropic | undefined;
  readonly croma: ConfiguracionCroma | undefined;
  readonly typesafe: ConfiguracionTypeSafe | undefined;
  readonly appWebUrl: string | undefined;
  readonly mcpServidores: ReadonlyArray<McpServidorConfig>;
}

export class AsistenteConfig extends Context.Service<AsistenteConfig, ConfiguracionAsistente>()(
  "@govtech/asistente/AsistenteConfig",
) {}

const ENDPOINT_POR_DEFECTO = "https://govtech-ai-foundry.services.ai.azure.com/openai/v1";
const DEPLOYMENT_POR_DEFECTO = "asistente";
export const ANTHROPIC_API_URL_DEFECTO = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_MODELO_ASISTENTE_DEFECTO = "claude-haiku-5-5";
const ANTHROPIC_TIMEOUT_DEFECTO_MS = 20_000;
export const CROMA_MCP_URL_DEFECTO = "https://api.croma.run/mcp";
const CROMA_TIMEOUT_DEFECTO_MS = 20_000;
export const TYPESAFE_MODELO_DEFECTO = "jev-latest";
const TYPESAFE_TIMEOUT_DEFECTO_MS = 8_000;

function texto(value: string | undefined): string | undefined {
  const limpio = value?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
}

function sinBarraFinal(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

function numeroPositivo(value: string | undefined, defecto: number): number {
  const limpio = texto(value);
  if (limpio === undefined) {
    return defecto;
  }
  const numero = Number(limpio);
  return Number.isFinite(numero) && numero > 0 ? Math.round(numero) : defecto;
}

function leerConfiguracionCroma(
  env: Record<string, string | undefined>,
): ConfiguracionCroma | undefined {
  const apiKey = texto(env.CROMA_API_KEY);
  if (apiKey === undefined) {
    return undefined;
  }

  return {
    url: sinBarraFinal(texto(env.CROMA_MCP_URL) ?? CROMA_MCP_URL_DEFECTO),
    apiKey,
    protocolo: "2025-11-25",
    timeoutMs: numeroPositivo(env.CROMA_TIMEOUT_MS, CROMA_TIMEOUT_DEFECTO_MS),
  };
}

function leerConfiguracionTypeSafe(
  env: Record<string, string | undefined>,
): ConfiguracionTypeSafe | undefined {
  const apiKey = texto(env.TYPESAFE_API_KEY);
  if (apiKey === undefined) {
    return undefined;
  }

  const apiUrlCruda = texto(env.TYPESAFE_API_URL);
  return {
    apiKey,
    apiUrl: apiUrlCruda === undefined ? undefined : sinBarraFinal(apiUrlCruda),
    modelo: texto(env.TYPESAFE_MODEL) ?? TYPESAFE_MODELO_DEFECTO,
    timeoutMs: numeroPositivo(env.TYPESAFE_TIMEOUT_MS, TYPESAFE_TIMEOUT_DEFECTO_MS),
  };
}

const CATALOGO_MCP_TIMEOUT_DEFECTO_MS = 10_000;

function normalizarUrlCatalogoMcp(urlCruda: string): string {
  const sinBarra = sinBarraFinal(urlCruda);
  try {
    const parsed = new URL(sinBarra);
    if (parsed.pathname === "/" || parsed.pathname === "") {
      return `${sinBarra}/mcp`;
    }
    return sinBarra;
  } catch {
    return sinBarra;
  }
}

/** Builds the `McpServidorConfig` pointing the assistant at the Cuidadores catalog MCP server. */
export function crearServidorCatalogoMcp(urlCruda: string, tokenCrudo?: string): McpServidorConfig {
  const url = normalizarUrlCatalogoMcp(urlCruda);
  const token = texto(tokenCrudo);
  if (token === undefined) {
    return new McpServidorConfig({
      nombre: "cuidadores",
      url,
      protocolo: "2026-07-28",
      prefijo: "cuidadores__",
      timeoutMs: CATALOGO_MCP_TIMEOUT_DEFECTO_MS,
    });
  }
  return new McpServidorConfig({
    nombre: "cuidadores",
    url,
    protocolo: "2026-07-28",
    prefijo: "cuidadores__",
    encabezados: [new EncabezadoMcp({ nombre: "Authorization", valor: `Bearer ${token}` })],
    timeoutMs: CATALOGO_MCP_TIMEOUT_DEFECTO_MS,
  });
}

function leerServidoresMcp(
  env: Record<string, string | undefined>,
): ReadonlyArray<McpServidorConfig> {
  const limpio = texto(env.MCP_SERVERS);
  const configurados =
    limpio === undefined
      ? []
      : Option.getOrElse(Schema.decodeUnknownOption(ListaMcpServidores)(limpio), () => []);

  const urlCatalogo = texto(env.CATALOGO_MCP_URL);
  if (urlCatalogo === undefined) {
    return configurados;
  }

  const servidorCatalogo = crearServidorCatalogoMcp(urlCatalogo, env.CATALOGO_MCP_TOKEN);
  const yaConfigurado = configurados.some(
    (item) => item.nombre === servidorCatalogo.nombre || item.url === servidorCatalogo.url,
  );
  return yaConfigurado ? configurados : [servidorCatalogo, ...configurados];
}

function leerConfiguracionAnthropic(
  env: Record<string, string | undefined>,
): ConfiguracionAnthropic | undefined {
  const apiKey = texto(env.ANTHROPIC_API_KEY);
  if (apiKey === undefined) {
    return undefined;
  }

  return {
    apiKey,
    apiUrl: sinBarraFinal(texto(env.ANTHROPIC_API_URL) ?? ANTHROPIC_API_URL_DEFECTO),
    modelo: texto(env.ANTHROPIC_MODELO_ASISTENTE) ?? ANTHROPIC_MODELO_ASISTENTE_DEFECTO,
    timeoutMs: numeroPositivo(env.ANTHROPIC_TIMEOUT_MS, ANTHROPIC_TIMEOUT_DEFECTO_MS),
  };
}

/**
 * Reads the Anthropic (primary when configured), Azure Foundry (fallback), TypeSafe Jev router,
 * Croma Code Mode, and extra MCP server configuration from any env map.
 */
export function leerConfiguracionAsistente(
  env: Record<string, string | undefined>,
): ConfiguracionAsistente {
  const webUrlCruda = texto(env.APP_WEB_URL);
  return {
    endpoint: sinBarraFinal(texto(env.AZURE_FOUNDRY_ENDPOINT) ?? ENDPOINT_POR_DEFECTO),
    apiKey: texto(env.AZURE_FOUNDRY_API_KEY),
    deployment: texto(env.AZURE_FOUNDRY_DEPLOYMENT) ?? DEPLOYMENT_POR_DEFECTO,
    anthropic: leerConfiguracionAnthropic(env),
    croma: leerConfiguracionCroma(env),
    typesafe: leerConfiguracionTypeSafe(env),
    appWebUrl: webUrlCruda === undefined ? undefined : sinBarraFinal(webUrlCruda),
    mcpServidores: leerServidoresMcp(env),
  };
}

export const AsistenteConfigLive = Layer.sync(AsistenteConfig, () =>
  leerConfiguracionAsistente(process.env),
);
