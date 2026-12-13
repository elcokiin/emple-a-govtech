import {
  AsistenteNoConfigurado,
  AsistenteNoRespondio,
  type DecisionEnrutamiento,
} from "@govtech/domain/asistente";
import { ocultarDatosPersonales } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Chat from "effect/ai/Chat";
import type * as AiError from "effect/ai/AiError";
import type * as LanguageModel from "effect/ai/LanguageModel";
import { AsistenteConfig } from "./config.ts";
import {
  EnrutadorPrompt,
  EnrutadorPromptLive,
  clasificarRespaldo,
  construirGuiaEnrutamiento,
  construirMensajeSeguimiento,
  seleccionHerramientasDe,
  type SeleccionHerramientas,
  type ServicioEnrutadorPrompt,
} from "./enrutador.ts";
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
  "Si tienes `croma_buscar` y `croma_ejecutar` (Code Mode), busca primero la herramienta oficial con `croma_buscar` y luego consúltala en un paso con `croma_ejecutar`.",
  "Si no tienes la fuente oficial (el Manual de Servicio a la Ciudadanía o la información de la entidad),",
  "dilo y no inventes normas, plazos ni datos.",
].join(" ");

/**
 * Prompt for a turn without bound tools. `gpt-oss` leaks raw harmony tokens
 * (`<|channel|>… to=container.exec`) when the prompt promises tools that were not bound, so the
 * system message must state the truth: this turn has no tools and no external sources.
 */
export const INSTRUCCIONES_SIN_HERRAMIENTAS = [
  "Eres el asistente para servidores públicos de Bogotá.",
  "Respondes en español claro, en máximo cuatro oraciones, con un paso concreto.",
  "No incluyas enlaces ni direcciones web si no aparecen en la pregunta.",
  "En este turno no tienes herramientas conectadas ni acceso a bases de datos, así que no intentes consultar ninguna.",
  "Si la pregunta necesita el Manual de Servicio a la Ciudadanía o un dato oficial que no conoces, dilo y sugiere escalar al área responsable;",
  "no inventes normas, plazos ni datos.",
].join(" ");

/** Full result of one assistant turn: primary reply, optional follow-up message, and Jev routing metadata. */
export interface ResultadoTurnoAsistente {
  readonly respuesta: string;
  readonly mensajeSeguimiento: string | undefined;
  readonly enrutamiento: DecisionEnrutamiento;
}

export interface ConversacionConModelo {
  /**
   * Answers one message from a public servant, returning the primary text reply.
   */
  readonly responder: (
    mensaje: string,
  ) => Effect.Effect<string, AsistenteNoConfigurado | AsistenteNoRespondio>;
  /**
   * Redacts personal data, routes the prompt with TypeSafe Jev (intent, `servidor` web route,
   * and required data sources), activates only the matching tools, and returns both the main
   * reply and an optional second follow-up message (e.g. simulator or Cuéntame).
   */
  readonly responderConRuta: (
    mensaje: string,
  ) => Effect.Effect<ResultadoTurnoAsistente, AsistenteNoConfigurado | AsistenteNoRespondio>;
}

export class Asistente extends Context.Service<Asistente, ConversacionConModelo>()(
  "@govtech/asistente/Asistente",
) {}

function mapearErrorModelo(error: AiError.AiError): AsistenteNoRespondio {
  return new AsistenteNoRespondio({
    motivo: `El modelo no pudo responder: ${error.message}`,
  });
}

interface InstruccionesTurno {
  readonly conHerramientas: string;
  readonly sinHerramientas: string;
}

function abrirSesion(mensajeSeguro: string, instrucciones: string) {
  return Chat.fromPrompt([
    { role: "system", content: instrucciones },
    { role: "user", content: mensajeSeguro },
  ]);
}

function ejecutarTurno(
  mensajeSeguro: string,
  herramientas: HerramientasAsistente["Service"],
  seleccion: SeleccionHerramientas,
  instrucciones: InstruccionesTurno,
): Effect.Effect<string, AsistenteNoRespondio, LanguageModel.LanguageModel> {
  return Effect.gen(function* () {
    return yield* herramientas.ejecutar(
      (caja) =>
        Effect.gen(function* () {
          const sesion = yield* abrirSesion(mensajeSeguro, instrucciones.conHerramientas);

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
          const sesion = yield* abrirSesion(mensajeSeguro, instrucciones.sinHerramientas);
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
      seleccion,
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
 * Redacts personal data before either Jev or the LLM sees the message, classifies intent and
 * required data sources, runs one tool-routed turn, and builds any follow-up message.
 */
function responderCon(
  herramientas: HerramientasAsistente["Service"],
  enrutador: ServicioEnrutadorPrompt,
  appWebUrl: string | undefined,
  mensaje: string,
): Effect.Effect<ResultadoTurnoAsistente, AsistenteNoRespondio, LanguageModel.LanguageModel> {
  return Effect.gen(function* () {
    const mensajeSeguro = ocultarDatosPersonales(mensaje).trim();
    const enrutamiento = yield* enrutador.clasificar(mensajeSeguro);
    const seleccion = seleccionHerramientasDe(enrutamiento);
    const instrucciones = {
      conHerramientas: [INSTRUCCIONES_ASISTENTE, construirGuiaEnrutamiento(enrutamiento, true)]
        .filter((parte) => parte !== "")
        .join(" "),
      sinHerramientas: [
        INSTRUCCIONES_SIN_HERRAMIENTAS,
        construirGuiaEnrutamiento(enrutamiento, false),
      ]
        .filter((parte) => parte !== "")
        .join(" "),
    };
    const respuesta = yield* ejecutarTurno(mensajeSeguro, herramientas, seleccion, instrucciones);
    const mensajeSeguimiento = construirMensajeSeguimiento(enrutamiento, appWebUrl);

    return {
      respuesta,
      mensajeSeguimiento,
      enrutamiento,
    };
  });
}

const ENRUTADOR_RESPALDO: ServicioEnrutadorPrompt = {
  clasificar: (mensajeSeguro) => Effect.succeed(clasificarRespaldo(mensajeSeguro)),
};

/**
 * Builds an `Asistente` backed by any `LanguageModel` and `HerramientasAsistente` layer.
 * Uses `EnrutadorPrompt` and `AsistenteConfig` when present in context, falling back to the
 * local router otherwise so tests can inject an in-memory `DecisionModel` or omit it.
 */
export const AsistenteConModeloLive = Layer.effect(
  Asistente,
  Effect.gen(function* () {
    const herramientas = yield* HerramientasAsistente;
    const modelo = yield* Effect.context<LanguageModel.LanguageModel>();
    const enrutadorOpt = yield* Effect.serviceOption(EnrutadorPrompt);
    const configOpt = yield* Effect.serviceOption(AsistenteConfig);
    const enrutador = Option.getOrElse(enrutadorOpt, () => ENRUTADOR_RESPALDO);
    const appWebUrl = Option.isSome(configOpt) ? configOpt.value.appWebUrl : undefined;

    const atender = (mensaje: string) =>
      responderCon(herramientas, enrutador, appWebUrl, mensaje).pipe(Effect.provideContext(modelo));

    return {
      responder: (mensaje) => atender(mensaje).pipe(Effect.map((resultado) => resultado.respuesta)),
      responderConRuta: atender,
    };
  }),
);

/**
 * Production layer: routes each PII-redacted prompt with TypeSafe Jev (`@effect/ai-typesafe`),
 * connects lazily to Azure AI Foundry (`@effect/ai-openai-compat`), and activates only the
 * Croma / MCP tools required for that turn.
 * Missing `AZURE_FOUNDRY_API_KEY` fails with `AsistenteNoConfigurado` when a turn is executed.
 */
export const AsistenteLive = Layer.effect(
  Asistente,
  Effect.gen(function* () {
    const config = yield* AsistenteConfig;
    const herramientas = yield* HerramientasAsistente;
    const enrutador = yield* EnrutadorPrompt;

    const atender = (mensaje: string) =>
      Effect.gen(function* () {
        const capaModelo = yield* crearCapaModeloAzure(config);
        return yield* responderCon(herramientas, enrutador, config.appWebUrl, mensaje).pipe(
          Effect.provide(capaModelo),
        );
      });

    return {
      responder: (mensaje) => atender(mensaje).pipe(Effect.map((resultado) => resultado.respuesta)),
      responderConRuta: atender,
    };
  }),
).pipe(Layer.provide(Layer.merge(HerramientasMcpLive, EnrutadorPromptLive)));
