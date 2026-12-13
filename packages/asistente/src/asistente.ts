import { AsistenteNoConfigurado, AsistenteNoRespondio } from "@govtech/domain/asistente";
import { ocultarDatosPersonales } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Chat from "effect/ai/Chat";
import type * as AiError from "effect/ai/AiError";
import type * as LanguageModel from "effect/ai/LanguageModel";
import { AsistenteConfig } from "./config.ts";
import { HerramientasAsistente, HerramientasMcpLive } from "./mcp.ts";
import { crearCapaModeloAzure } from "./modelo.ts";

const ESPERA_MAXIMA = Duration.seconds(60);
const MAX_PASOS_HERRAMIENTAS = 5;

/** Keeps answers short, in Spanish, and grounded in official sources. */
export const INSTRUCCIONES_ASISTENTE = [
  "Eres el asistente para servidores públicos de Bogotá.",
  "Respondes en español claro, en máximo cuatro oraciones, con un paso concreto.",
  "No incluyas enlaces ni direcciones web si no aparecen en la pregunta o en una herramienta oficial.",
  "Cuando tengas herramientas conectadas (MCP), consúltalas antes de responder y cita la fuente y la fecha.",
  "Si no tienes la fuente oficial (el Manual de Servicio a la Ciudadanía o la información de la entidad),",
  "dilo y no inventes normas, plazos ni datos.",
].join(" ");

export interface ConversacionConModelo {
  /**
   * Answers one message from a public servant. Redacts personal data before sending it to
   * the model and runs up to `MAX_PASOS_HERRAMIENTAS` tool-calling turns when MCP tools exist.
   */
  readonly responder: (
    mensaje: string,
  ) => Effect.Effect<string, AsistenteNoConfigurado | AsistenteNoRespondio>;
}

export class Asistente extends Context.Service<Asistente, ConversacionConModelo>()(
  "@govtech/asistente/Asistente",
) {}

function mapearErrorModelo(error: AiError.AiError): AsistenteNoRespondio {
  return new AsistenteNoRespondio({
    motivo: `El modelo no pudo responder: ${error.message}`,
  });
}

function ejecutarTurno(
  mensajeSeguro: string,
  herramientas: HerramientasAsistente["Service"],
): Effect.Effect<string, AsistenteNoRespondio, LanguageModel.LanguageModel> {
  return Effect.gen(function* () {
    const sesion = yield* Chat.fromPrompt([
      { role: "system", content: INSTRUCCIONES_ASISTENTE },
      { role: "user", content: mensajeSeguro },
    ]);

    return yield* herramientas.ejecutar(
      (caja) =>
        Effect.gen(function* () {
          for (let paso = 0; paso < MAX_PASOS_HERRAMIENTAS; paso += 1) {
            const respuesta = yield* sesion
              .generateText({ prompt: [], toolkit: caja })
              .pipe(Effect.mapError(mapearErrorModelo));

            if (respuesta.toolCalls.length === 0) {
              const texto = respuesta.text.trim();
              return texto === ""
                ? yield* Effect.fail(
                    new AsistenteNoRespondio({ motivo: "El modelo no devolvió texto." }),
                  )
                : texto;
            }
          }

          const cierre = yield* sesion
            .generateText({ prompt: [] })
            .pipe(Effect.mapError(mapearErrorModelo));
          const textoFinal = cierre.text.trim();
          return textoFinal === ""
            ? yield* Effect.fail(
                new AsistenteNoRespondio({
                  motivo: "El modelo agotó los pasos de herramientas sin responder.",
                }),
              )
            : textoFinal;
        }),
      () =>
        Effect.gen(function* () {
          const respuesta = yield* sesion
            .generateText({ prompt: [] })
            .pipe(Effect.mapError(mapearErrorModelo));
          const texto = respuesta.text.trim();
          return texto === ""
            ? yield* Effect.fail(
                new AsistenteNoRespondio({ motivo: "El modelo no devolvió texto." }),
              )
            : texto;
        }),
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: ESPERA_MAXIMA,
      orElse: () =>
        Effect.fail(
          new AsistenteNoRespondio({ motivo: "El modelo tardó demasiado en responder." }),
        ),
    }),
  );
}

/**
 * Redacts personal data before the model sees the message and runs one turn.
 */
function responderCon(
  herramientas: HerramientasAsistente["Service"],
  mensaje: string,
): Effect.Effect<string, AsistenteNoRespondio, LanguageModel.LanguageModel> {
  return ejecutarTurno(ocultarDatosPersonales(mensaje).trim(), herramientas);
}

/**
 * Builds an `Asistente` backed by any `LanguageModel` and `HerramientasAsistente` layer.
 * Tests use this seam with an in-memory `LanguageModel` and local or MCP tools.
 */
export const AsistenteConModeloLive = Layer.effect(
  Asistente,
  Effect.gen(function* () {
    const herramientas = yield* HerramientasAsistente;
    const modelo = yield* Effect.context<LanguageModel.LanguageModel>();

    return {
      responder: (mensaje) =>
        responderCon(herramientas, mensaje).pipe(Effect.provideContext(modelo)),
    };
  }),
);

/**
 * Production layer: connects lazily to Azure AI Foundry (`@effect/ai-openai-compat`) and
 * discovers tools from every remote MCP server configured in `AsistenteConfig.mcpServidores`.
 * Missing `AZURE_FOUNDRY_API_KEY` fails with `AsistenteNoConfigurado` when a turn is executed.
 */
export const AsistenteLive = Layer.effect(
  Asistente,
  Effect.gen(function* () {
    const config = yield* AsistenteConfig;
    const herramientas = yield* HerramientasAsistente;

    return {
      responder: (mensaje) =>
        Effect.gen(function* () {
          const capaModelo = yield* crearCapaModeloAzure(config);
          return yield* responderCon(herramientas, mensaje).pipe(Effect.provide(capaModelo));
        }),
    };
  }),
).pipe(Layer.provide(HerramientasMcpLive));
