import * as OpenAiClient from "@effect/ai-openai-compat/OpenAiClient";
import * as OpenAiLanguageModel from "@effect/ai-openai-compat/OpenAiLanguageModel";
import { AsistenteNoConfigurado } from "@govtech/domain/asistente";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import type * as LanguageModel from "effect/ai/LanguageModel";
import type { ConfiguracionAsistente } from "./config.ts";

const MAX_TOKENS_SALIDA = 800;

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
