import * as TypeSafeClient from "@effect/ai-typesafe/TypeSafeClient";
import * as TypeSafeDecisionModel from "@effect/ai-typesafe/TypeSafeDecisionModel";
import type * as TypeSafeSchema from "@effect/ai-typesafe/TypeSafeSchema";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as AiError from "effect/ai/AiError";
import { describe, expect, it } from "vitest";
import {
  AnalizadorSentimiento,
  AnalizadorSentimientoConDecisionModelLive,
  TARJETA_AYUDA_URGENTE_WHATSAPP,
  analizarSentimientoRespaldo,
  clasificarTipoAudioRespaldo,
  construirRespuestaPersonalizadaCatarsis,
  detectarSenalUrgente,
} from "../src/index.ts";

const crearCapaDecisionTypeSafe = (
  systemOne: (
    request: typeof TypeSafeSchema.SystemOneRequest.Type,
  ) => Effect.Effect<typeof TypeSafeSchema.SystemOneResponse.Type, AiError.AiError>,
) =>
  TypeSafeDecisionModel.layer({ model: "jev-latest" }).pipe(
    Layer.provide(
      Layer.effect(
        TypeSafeClient.TypeSafeClient,
        Effect.gen(function* () {
          const client = yield* HttpClient.HttpClient;
          return {
            client,
            systemOne,
            listModels: () => Effect.succeed({ models: [] }),
          };
        }),
      ).pipe(Layer.provide(FetchHttpClient.layer)),
    ),
  );

describe("AnalizadorSentimiento (Jev + respaldo)", () => {
  it("classifies positive, loaded, and urgent Spanish catharsis with local fallback", () => {
    const positivo = analizarSentimientoRespaldo(
      "Hoy me fue muy bien, me sentí tranquilo y satisfecho porque logré ayudar a varias personas.",
    );
    expect(positivo.sentimiento).toBe("positivo");
    expect(positivo.sensacion).toBe("bien");
    expect(positivo.satisfaccion).toBe("alta");
    expect(positivo.requiereApoyo).toBe(false);
    expect(positivo.origen).toBe("respaldo");

    const cargado = analizarSentimientoRespaldo(
      "Esta semana estuvo muy pesada, me siento agotado y frustrado con tantos casos difíciles.",
    );
    expect(cargado.sentimiento).toBe("negativo");
    expect(cargado.sensacion).toBe("cargado");
    expect(cargado.satisfaccion).toBe("baja");
    expect(cargado.requiereApoyo).toBe(false);

    const urgente = analizarSentimientoRespaldo(
      "Un usuario me amenazó en la ventanilla y siento que no puedo más, necesito hablar con alguien.",
    );
    expect(urgente.sentimiento).toBe("negativo");
    expect(urgente.sensacion).toBe("necesito_hablar");
    expect(urgente.requiereApoyo).toBe(true);
    expect(detectarSenalUrgente("Me amenazó con un arma en el punto")).toBe(true);
    expect(detectarSenalUrgente("Un ciudadano llegó con un machete a la ventanilla")).toBe(true);
  });

  it("distinguishes operational audio consultations from emotional catharsis in fallback", () => {
    const consultaCedula = clasificarTipoAudioRespaldo(
      "Si la persona no tiene documento de identidad físico y tampoco se acuerda del número de la cédula, ¿cómo le hago? ¿Qué hago?",
    );
    expect(consultaCedula.tipo).toBe("consulta");
    expect(consultaCedula.origen).toBe("respaldo");

    const catarsisEmocional = clasificarTipoAudioRespaldo(
      "Esta semana estuvo muy pesada, me siento agotado y frustrado con tantos casos difíciles.",
    );
    expect(catarsisEmocional.tipo).toBe("catarsis");

    const catarsisMachete = clasificarTipoAudioRespaldo(
      "Hoy llegó una persona con un machete gritando en el punto y me asusté mucho.",
    );
    expect(catarsisMachete.tipo).toBe("catarsis");
  });

  it("classifies audio intent via TypeSafe Jev, keeps urgent override, and degrades cleanly on network failure", async () => {
    let fallar = false;

    const capaJev = crearCapaDecisionTypeSafe(() => {
      if (fallar) {
        return Effect.fail(
          AiError.make({
            module: "TypeSafeClient",
            method: "systemOne",
            reason: new AiError.NetworkError({
              reason: "TransportError",
              method: "POST",
              url: "https://api.typesafe.ai/v1/systemone",
              description: "Sin conexión",
            }),
          }),
        );
      }

      return Effect.succeed({
        model: "jev-1.14.0",
        usage: { input_tokens: 28, output_tokens: 2 },
        answers: {
          tipo: {
            type: "choice",
            choice: "consulta",
            probabilities: { consulta: 0.93, catarsis: 0.07 },
            confidence: 0.93,
          },
        },
      });
    });

    const capa = AnalizadorSentimientoConDecisionModelLive("jev-latest").pipe(
      Layer.provide(capaJev),
    );

    const consulta = await Effect.runPromise(
      Effect.gen(function* () {
        const analizador = yield* AnalizadorSentimiento;
        return yield* analizador.clasificarTipoAudio(
          "Si la persona no tiene documento de identidad físico ni recuerda la cédula, ¿cómo hago?",
        );
      }).pipe(Effect.provide(capa)),
    );
    expect(consulta.tipo).toBe("consulta");
    expect(consulta.origen).toBe("jev");
    expect(consulta.confianza).toBeGreaterThan(0.9);

    // Deterministic safety override: urgent risk signals always stay in catarsis
    const urgente = await Effect.runPromise(
      Effect.gen(function* () {
        const analizador = yield* AnalizadorSentimiento;
        return yield* analizador.clasificarTipoAudio(
          "Me amenazaron con un machete en la ventanilla, ¿qué hago?",
        );
      }).pipe(Effect.provide(capa)),
    );
    expect(urgente.tipo).toBe("catarsis");

    fallar = true;
    const respaldo = await Effect.runPromise(
      Effect.gen(function* () {
        const analizador = yield* AnalizadorSentimiento;
        return yield* analizador.clasificarTipoAudio(
          "¿Cómo atiendo a una persona sin documento de identidad?",
        );
      }).pipe(Effect.provide(capa)),
    );
    expect(respaldo.origen).toBe("respaldo");
    expect(respaldo.tipo).toBe("consulta");
  });

  it("maps TypeSafe Jev System One probabilities into AnalisisSentimientoCatarsis and degrades cleanly on network failure", async () => {
    let fallar = false;

    const capaJev = crearCapaDecisionTypeSafe(() => {
      if (fallar) {
        return Effect.fail(
          AiError.make({
            module: "TypeSafeClient",
            method: "systemOne",
            reason: new AiError.NetworkError({
              reason: "TransportError",
              method: "POST",
              url: "https://api.typesafe.ai/v1/systemone",
              description: "Sin conexión",
            }),
          }),
        );
      }

      return Effect.succeed({
        model: "jev-1.14.0",
        usage: { input_tokens: 35, output_tokens: 6 },
        answers: {
          sentimiento: {
            type: "choice",
            choice: "negativo",
            probabilities: { positivo: 0.03, neutro: 0.06, negativo: 0.91 },
            confidence: 0.91,
          },
          sensacion: {
            type: "choice",
            choice: "cargado",
            probabilities: { bien: 0.02, regular: 0.07, cargado: 0.87, necesito_hablar: 0.04 },
            confidence: 0.87,
          },
          satisfaccion: {
            type: "choice",
            choice: "baja",
            probabilities: { alta: 0.05, media: 0.13, baja: 0.82 },
            confidence: 0.82,
          },
          requiereApoyo: { type: "noul", noul: 0.18 },
        },
      });
    });

    const capa = AnalizadorSentimientoConDecisionModelLive("jev-latest").pipe(
      Layer.provide(capaJev),
    );

    const resultado = await Effect.runPromise(
      Effect.gen(function* () {
        const analizador = yield* AnalizadorSentimiento;
        return yield* analizador.analizar("Tuve una semana muy dura atendiendo reclamos.");
      }).pipe(Effect.provide(capa)),
    );

    expect(resultado.origen).toBe("jev");
    expect(resultado.modelo).toBe("jev-latest");
    expect(resultado.sentimiento).toBe("negativo");
    expect(resultado.sensacion).toBe("cargado");
    expect(resultado.satisfaccion).toBe("baja");
    expect(resultado.puntajeSatisfaccion).toBeLessThan(40);
    expect(resultado.requiereApoyo).toBe(false);

    fallar = true;
    const respaldo = await Effect.runPromise(
      Effect.gen(function* () {
        const analizador = yield* AnalizadorSentimiento;
        return yield* analizador.analizar("Me siento feliz y motivado con el equipo.");
      }).pipe(Effect.provide(capa)),
    );

    expect(respaldo.origen).toBe("respaldo");
    expect(respaldo.sentimiento).toBe("positivo");
    expect(respaldo.sensacion).toBe("bien");
  });

  it("includes the fixed urgent support card when requiereApoyo is true and adapts copy for remembered consent", () => {
    const urgente = analizarSentimientoRespaldo(
      "No puedo más, necesito hablar con alguien urgente.",
    );
    const mensaje = construirRespuestaPersonalizadaCatarsis(urgente, "https://cuidadores.example");
    expect(mensaje).toContain(TARJETA_AYUDA_URGENTE_WHATSAPP);
    expect(mensaje).toContain("https://cuidadores.example/?vista=catarsis");

    const cargado = analizarSentimientoRespaldo(
      "Esta semana estuve muy cansado y agotado con tantos casos.",
    );
    const conConsentimientoPrevio = construirRespuestaPersonalizadaCatarsis(
      cargado,
      "https://cuidadores.example",
      { consentimientoPrevio: true },
    );
    expect(conConsentimientoPrevio).not.toContain("Gracias por autorizarlo");
    expect(conConsentimientoPrevio).toContain("Recibí tu nota de voz");
  });
});
