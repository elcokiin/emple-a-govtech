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

const ListaMcpServidores = Schema.fromJsonString(Schema.Array(McpServidorConfig));

/**
 * Where the assistant sends its questions and which MCP servers it can query.
 * Keys stay on the server; the browser never sees them.
 */
export interface ConfiguracionAsistente {
  readonly endpoint: string;
  readonly apiKey: string | undefined;
  readonly deployment: string;
  readonly mcpServidores: ReadonlyArray<McpServidorConfig>;
}

export class AsistenteConfig extends Context.Service<AsistenteConfig, ConfiguracionAsistente>()(
  "@govtech/asistente/AsistenteConfig",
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

function leerServidoresMcp(crudo: string | undefined): ReadonlyArray<McpServidorConfig> {
  const limpio = texto(crudo);
  if (limpio === undefined) {
    return [];
  }

  return Option.getOrElse(Schema.decodeUnknownOption(ListaMcpServidores)(limpio), () => []);
}

/** Reads the Azure Foundry and MCP server configuration from any environment map. */
export function leerConfiguracionAsistente(
  env: Record<string, string | undefined>,
): ConfiguracionAsistente {
  return {
    endpoint: sinBarraFinal(texto(env.AZURE_FOUNDRY_ENDPOINT) ?? ENDPOINT_POR_DEFECTO),
    apiKey: texto(env.AZURE_FOUNDRY_API_KEY),
    deployment: texto(env.AZURE_FOUNDRY_DEPLOYMENT) ?? DEPLOYMENT_POR_DEFECTO,
    mcpServidores: leerServidoresMcp(env.MCP_SERVERS),
  };
}

export const AsistenteConfigLive = Layer.sync(AsistenteConfig, () =>
  leerConfiguracionAsistente(process.env),
);
