import * as OpenAiClient from "@effect/ai-openai-compat/OpenAiClient";
import * as OpenAiLanguageModel from "@effect/ai-openai-compat/OpenAiLanguageModel";
import { AsistenteNoConfigurado } from "@govtech/domain/asistente";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as AiError from "effect/ai/AiError";
import * as LanguageModel from "effect/ai/LanguageModel";
import * as Prompt from "effect/ai/Prompt";
import type * as Response from "effect/ai/Response";
import * as Tool from "effect/ai/Tool";
import type { ConfiguracionAnthropic, ConfiguracionAsistente } from "./config.ts";

const MAX_TOKENS_SALIDA = 800;
const ANTHROPIC_VERSION = "2023-06-01";

/** One resolved generative model provider candidate, ordered by priority. */
export interface ProveedorModeloResuelto {
  readonly proveedor: "anthropic" | "azure";
  readonly modelo: string;
  readonly capa: Layer.Layer<LanguageModel.LanguageModel>;
}

const ObjetoJson = Schema.Record(Schema.String, Schema.Json);
type ObjetoJson = typeof ObjetoJson.Type;

const BloqueTextoAnthropic = Schema.Struct({
  type: Schema.Literal("text"),
  text: Schema.String,
});

const BloqueToolUseAnthropic = Schema.Struct({
  type: Schema.Literal("tool_use"),
  id: Schema.String,
  name: Schema.String,
  input: Schema.Json,
});

const BloqueDesconocidoAnthropic = Schema.Struct({
  type: Schema.String,
});

const RespuestaAnthropic = Schema.Struct({
  id: Schema.optionalKey(Schema.String),
  model: Schema.optionalKey(Schema.String),
  content: Schema.Array(
    Schema.Union([BloqueTextoAnthropic, BloqueToolUseAnthropic, BloqueDesconocidoAnthropic]),
  ),
});

interface BloqueEntradaAnthropic {
  readonly type: "text" | "tool_use" | "tool_result";
  readonly text?: string;
  readonly id?: string;
  readonly name?: string;
  readonly input?: ObjetoJson;
  readonly tool_use_id?: string;
  readonly content?: string;
}

interface MensajeEntradaAnthropic {
  readonly role: "user" | "assistant";
  readonly content: Array<BloqueEntradaAnthropic>;
}

interface PromptAnthropicSerializado {
  readonly system: string | undefined;
  readonly messages: ReadonlyArray<MensajeEntradaAnthropic>;
}

interface HerramientaAnthropic {
  readonly name: string;
  readonly description: string;
  readonly input_schema: ObjetoJson;
}

interface CuerpoPeticionAnthropic {
  readonly model: string;
  readonly max_tokens: number;
  readonly messages: ReadonlyArray<MensajeEntradaAnthropic>;
  readonly system?: string;
  readonly tools?: ReadonlyArray<HerramientaAnthropic>;
}

const decodificarObjetoJson = Schema.decodeUnknownOption(ObjetoJson);
const OBJETO_JSON_VACIO: ObjetoJson = {};

function agregarMensajeAnthropic(
  destino: Array<MensajeEntradaAnthropic>,
  role: "user" | "assistant",
  bloques: ReadonlyArray<BloqueEntradaAnthropic>,
): void {
  if (bloques.length === 0) {
    return;
  }
  const ultimo = destino[destino.length - 1];
  if (ultimo !== undefined && ultimo.role === role) {
    ultimo.content.push(...bloques);
    return;
  }
  destino.push({ role, content: [...bloques] });
}

function serializarPromptAnthropic(prompt: Prompt.Prompt): PromptAnthropicSerializado {
  const sistema: Array<string> = [];
  const messages: Array<MensajeEntradaAnthropic> = [];

  for (const message of prompt.content) {
    switch (message.role) {
      case "system": {
        const texto = message.content.trim();
        if (texto !== "") {
          sistema.push(texto);
        }
        break;
      }
      case "user": {
        const bloques: Array<BloqueEntradaAnthropic> = [];
        for (const part of message.content) {
          if (part.type === "text" && part.text !== "") {
            bloques.push({ type: "text", text: part.text });
          }
        }
        agregarMensajeAnthropic(messages, "user", bloques);
        break;
      }
      case "assistant": {
        const bloques: Array<BloqueEntradaAnthropic> = [];
        for (const part of message.content) {
          if (part.type === "text" && part.text !== "") {
            bloques.push({ type: "text", text: part.text });
          } else if (part.type === "tool-call" && !part.providerExecuted) {
            bloques.push({
              type: "tool_use",
              id: part.id,
              name: part.name,
              input: Option.getOrElse(decodificarObjetoJson(part.params), () => OBJETO_JSON_VACIO),
            });
          }
        }
        agregarMensajeAnthropic(messages, "assistant", bloques);
        break;
      }
      case "tool": {
        const bloques: Array<BloqueEntradaAnthropic> = [];
        for (const part of message.content) {
          if (part.type === "tool-approval-response") {
            continue;
          }
          const contenido =
            part.modelOutput !== undefined
              ? Prompt.toolModelOutputToText(part.modelOutput)
              : Predicate.isString(part.result)
                ? part.result
                : JSON.stringify(part.result);
          bloques.push({
            type: "tool_result",
            tool_use_id: part.id,
            content: contenido,
          });
        }
        agregarMensajeAnthropic(messages, "user", bloques);
        break;
      }
    }
  }

  return {
    system: sistema.length > 0 ? sistema.join("\n\n") : undefined,
    messages,
  };
}

function prepararHerramientasAnthropic(
  tools: ReadonlyArray<Tool.Any>,
): ReadonlyArray<HerramientaAnthropic> {
  const salida: Array<HerramientaAnthropic> = [];

  for (const tool of tools) {
    if (!Tool.isUserDefined(tool) && !Tool.isDynamic(tool)) {
      continue;
    }
    const esquemaCrudo: unknown =
      Tool.isDynamic(tool) && tool.jsonSchema !== undefined
        ? tool.jsonSchema
        : LanguageModel.defaultCodecTransformer(tool.parametersSchema).jsonSchema;

    const esquemaBase = Option.getOrElse(
      decodificarObjetoJson(esquemaCrudo),
      () => OBJETO_JSON_VACIO,
    );
    const inputSchema: ObjetoJson =
      esquemaBase["type"] === "object"
        ? esquemaBase
        : { type: "object", properties: {}, ...esquemaBase };

    salida.push({
      name: tool.name,
      description: Tool.getDescription(tool) ?? tool.name,
      input_schema: inputSchema,
    });
  }

  return salida;
}

function errorAnthropic(descripcion: string, metodo = "generateText"): AiError.AiError {
  return AiError.make({
    module: "AnthropicLanguageModel",
    method: metodo,
    reason: new AiError.InternalProviderError({ description: descripcion }),
  });
}

/**
 * Builds an Effect `LanguageModel` layer backed by Anthropic's `/v1/messages` API with full
 * tool-calling support (for MCP and Croma Code Mode), running via standard Web Fetch.
 */
export function crearCapaModeloAnthropic(
  config: ConfiguracionAnthropic,
  maxTokensSalida = MAX_TOKENS_SALIDA,
): Layer.Layer<LanguageModel.LanguageModel> {
  return Layer.effect(
    LanguageModel.LanguageModel,
    Effect.gen(function* () {
      const http = yield* HttpClient.HttpClient;

      return yield* LanguageModel.make({
        generateText: (options) =>
          Effect.gen(function* () {
            const { system, messages } = serializarPromptAnthropic(options.prompt);
            const tools = prepararHerramientasAnthropic(options.tools);

            const cuerpo: CuerpoPeticionAnthropic = {
              model: config.modelo,
              max_tokens: maxTokensSalida,
              messages,
              ...(system !== undefined ? { system } : undefined),
              ...(tools.length > 0 ? { tools } : undefined),
            };

            const peticion = HttpClientRequest.post(config.apiUrl).pipe(
              HttpClientRequest.setHeader("x-api-key", config.apiKey),
              HttpClientRequest.setHeader("anthropic-version", ANTHROPIC_VERSION),
              HttpClientRequest.setHeader("content-type", "application/json"),
              HttpClientRequest.bodyJsonUnsafe(cuerpo),
            );

            const respuestaHttp = yield* http.execute(peticion).pipe(
              Effect.timeoutOrElse({
                duration: Duration.millis(config.timeoutMs),
                orElse: () =>
                  Effect.fail(
                    errorAnthropic(`Anthropic excedió el tiempo máximo de ${config.timeoutMs} ms.`),
                  ),
              }),
              Effect.mapError((error) =>
                error instanceof AiError.AiError
                  ? error
                  : errorAnthropic(`Error de red llamando a Anthropic: ${String(error)}`),
              ),
            );

            const textoCrudo = yield* respuestaHttp.text.pipe(
              Effect.mapError((error) =>
                errorAnthropic(`No se pudo leer la respuesta de Anthropic: ${String(error)}`),
              ),
            );

            if (respuestaHttp.status < 200 || respuestaHttp.status >= 300) {
              return yield* Effect.fail(
                errorAnthropic(
                  `Anthropic respondió HTTP ${respuestaHttp.status}: ${textoCrudo.slice(0, 300)}`,
                ),
              );
            }

            const decodificada = yield* Schema.decodeUnknownEffect(
              Schema.fromJsonString(RespuestaAnthropic),
            )(textoCrudo).pipe(
              Effect.mapError((error) =>
                errorAnthropic(`Respuesta inesperada de Anthropic: ${String(error)}`),
              ),
            );

            const partes: Array<Response.PartEncoded> = [];
            for (const bloque of decodificada.content) {
              if (bloque.type === "text" && "text" in bloque && bloque.text.length > 0) {
                partes.push({ type: "text", text: bloque.text });
              } else if (bloque.type === "tool_use" && "id" in bloque && "name" in bloque) {
                partes.push({
                  type: "tool-call",
                  id: bloque.id,
                  name: bloque.name,
                  params: Option.getOrElse(
                    decodificarObjetoJson(bloque.input),
                    () => OBJETO_JSON_VACIO,
                  ),
                  providerExecuted: false,
                });
              }
            }

            return partes;
          }),
        streamText: () => Stream.empty,
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

/**
 * Builds an Effect `LanguageModel` layer backed by Azure AI Foundry's OpenAI v1
 * `/chat/completions` route, authenticating with the `api-key` header and using
 * standard Web Fetch so it runs identically on Bun and Cloudflare Workers.
 */
export function crearCapaModeloAzure(
  config: ConfiguracionAsistente,
  maxTokensSalida = MAX_TOKENS_SALIDA,
): Effect.Effect<Layer.Layer<LanguageModel.LanguageModel>, AsistenteNoConfigurado> {
  const apiKey = config.apiKey;
  if (apiKey === undefined) {
    return Effect.fail(
      new AsistenteNoConfigurado({ motivo: "Falta configurar AZURE_FOUNDRY_API_KEY." }),
    );
  }

  const cliente = OpenAiClient.layer({
    apiUrl: config.endpoint,
    transformClient: (http) =>
      http.pipe(HttpClient.mapRequest(HttpClientRequest.setHeader("api-key", apiKey))),
  }).pipe(Layer.provide(FetchHttpClient.layer));

  // `gpt-oss-120b` in Azure Foundry does not honour `strict: true` tool schemas: it reasons about
  // the call, returns an empty `content` and never emits `tool_calls`. Without strict schemas it
  // calls the tools normally, so the assistant keeps its Croma queries.
  const modelo = OpenAiLanguageModel.layer({
    model: config.deployment,
    config: { max_output_tokens: maxTokensSalida, strictJsonSchema: false },
  }).pipe(Layer.provide(cliente));

  return Effect.succeed(modelo);
}

/**
 * Resolves the ordered chain of generative model providers for the assistant:
 * 1. Anthropic Claude (primary when `ANTHROPIC_API_KEY` is configured),
 * 2. Azure AI Foundry (automatic fallback when `AZURE_FOUNDRY_API_KEY` is configured).
 */
export function resolverCapasModelo(
  config: ConfiguracionAsistente,
  maxTokensSalida = MAX_TOKENS_SALIDA,
): Effect.Effect<ReadonlyArray<ProveedorModeloResuelto>, AsistenteNoConfigurado> {
  return Effect.gen(function* () {
    const proveedores: Array<ProveedorModeloResuelto> = [];

    if (config.anthropic !== undefined) {
      proveedores.push({
        proveedor: "anthropic",
        modelo: config.anthropic.modelo,
        capa: crearCapaModeloAnthropic(config.anthropic, maxTokensSalida),
      });
    }

    if (config.apiKey !== undefined) {
      const capaAzure = yield* crearCapaModeloAzure(config, maxTokensSalida);
      proveedores.push({
        proveedor: "azure",
        modelo: config.deployment,
        capa: capaAzure,
      });
    }

    if (proveedores.length === 0) {
      return yield* Effect.fail(
        new AsistenteNoConfigurado({
          motivo: "Falta configurar ANTHROPIC_API_KEY o AZURE_FOUNDRY_API_KEY.",
        }),
      );
    }

    return proveedores;
  });
}
