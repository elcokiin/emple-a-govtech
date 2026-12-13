import { AsistenteNoConfigurado, AsistenteNoRespondio } from "@govtech/domain/asistente";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { AsistenteConfig } from "./config.ts";

const ESPERA_MAXIMA_MS = 60_000;

/** Keeps answers short and stops the model from inventing rules or deadlines. */
const INSTRUCCIONES = [
  "Eres el asistente para servidores públicos de Bogotá.",
  "Respondes en español claro, en máximo cuatro oraciones, con un paso concreto.",
  "No incluyas enlaces ni direcciones web si no aparecen en la pregunta.",
  "Si no tienes la fuente oficial (el Manual de Servicio a la Ciudadanía o la información de la entidad),",
  "dilo y no inventes normas, plazos ni datos.",
].join(" ");

const RespuestaDelModelo = Schema.Struct({
  model: Schema.optional(Schema.String),
  choices: Schema.Array(
    Schema.Struct({
      message: Schema.Struct({
        content: Schema.optional(Schema.NullOr(Schema.String)),
      }),
    }),
  ),
});

export interface ConversacionConModelo {
  /** Sends one question and returns the answer as plain text. */
  readonly responder: (
    mensaje: string,
  ) => Effect.Effect<string, AsistenteNoConfigurado | AsistenteNoRespondio>;
}

export class Asistente extends Context.Service<Asistente, ConversacionConModelo>()(
  "@govtech/api/Asistente",
) {}

/**
 * Talks to the Foundry deployment through the OpenAI v1 route. The deployment name goes in
 * `model`, and the key travels in the `api-key` header, never in the payload.
 */
export const AsistenteLive = Layer.effect(
  Asistente,
  Effect.gen(function* () {
    const config = yield* AsistenteConfig;

    const responder: ConversacionConModelo["responder"] = (mensaje) =>
      Effect.gen(function* () {
        const apiKey = config.apiKey;
        if (apiKey === undefined) {
          return yield* Effect.fail(
            new AsistenteNoConfigurado({ motivo: "Falta configurar AZURE_FOUNDRY_API_KEY." }),
          );
        }

        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${config.endpoint}/chat/completions`, {
              method: "POST",
              headers: { "content-type": "application/json", "api-key": apiKey },
              body: JSON.stringify({
                model: config.deployment,
                messages: [
                  { role: "system", content: INSTRUCCIONES },
                  { role: "user", content: mensaje },
                ],
                max_tokens: 800,
              }),
              signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
            }),
          catch: (cause) =>
            new AsistenteNoRespondio({ motivo: `No se pudo llegar al modelo: ${String(cause)}` }),
        });

        if (!response.ok) {
          const detalle = yield* Effect.tryPromise({
            try: () => response.text(),
            catch: () => new Error("Sin detalle"),
          }).pipe(Effect.orElseSucceed(() => ""));
          return yield* Effect.fail(
            new AsistenteNoRespondio({
              motivo: `El modelo respondió ${response.status}: ${detalle.slice(0, 300)}`,
            }),
          );
        }

        const cuerpo = yield* Effect.tryPromise({
          try: () => response.text(),
          catch: (cause) =>
            new AsistenteNoRespondio({ motivo: `Respuesta ilegible: ${String(cause)}` }),
        });

        const decodificado = yield* Schema.decodeUnknownEffect(
          Schema.fromJsonString(RespuestaDelModelo),
        )(cuerpo).pipe(
          Effect.catchTag("SchemaError", () =>
            Effect.fail(
              new AsistenteNoRespondio({ motivo: "El modelo devolvió un cuerpo inesperado." }),
            ),
          ),
        );

        const [primera] = decodificado.choices;
        const respuesta = primera?.message.content?.trim();
        return respuesta === undefined || respuesta === ""
          ? yield* Effect.fail(new AsistenteNoRespondio({ motivo: "El modelo no devolvió texto." }))
          : respuesta;
      });

    return { responder };
  }),
);
