import * as TypeSafeClient from "@effect/ai-typesafe/TypeSafeClient";
import * as TypeSafeDecisionModel from "@effect/ai-typesafe/TypeSafeDecisionModel";
import * as AiError from "effect/ai/AiError";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { clasificarSituacionJev } from "../src/index.ts";

/** Jev double: answers with the given label and confidence, or fails when there is none. */
const jevFalso = (respuesta?: { readonly label: string; readonly confidence: number }) =>
  TypeSafeDecisionModel.layer({ model: "jev-latest" }).pipe(
    Layer.provide(
      Layer.effect(
        TypeSafeClient.TypeSafeClient,
        Effect.gen(function* () {
          const client = yield* HttpClient.HttpClient;
          return {
            client,
            systemOne: () =>
              respuesta === undefined
                ? Effect.fail(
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
                  )
                : Effect.succeed({
                    model: "jev-1.14.0",
                    usage: { input_tokens: 10, output_tokens: 2 },
                    answers: {
                      situacion: {
                        type: "choice" as const,
                        choice: respuesta.label,
                        probabilities: {
                          "persona-molesta": 0,
                          "no-se-el-tramite": 0,
                          agresion: 0,
                          "persona-en-crisis": 0,
                          otra: 0,
                          "me-siento-sobrepasado": 1 - respuesta.confidence,
                          [respuesta.label]: respuesta.confidence,
                        },
                        confidence: respuesta.confidence,
                      },
                    },
                  }),
            listModels: () => Effect.succeed({ models: [] }),
          };
        }),
      ).pipe(Layer.provide(FetchHttpClient.layer)),
    ),
  );

const clasificar = (respuesta?: { readonly label: string; readonly confidence: number }) =>
  Effect.runPromise(
    clasificarSituacionJev("Una persona grita").pipe(Effect.provide(jevFalso(respuesta))),
  );

describe("clasificarSituacionJev", () => {
  it("returns the situation when Jev is confident", async () => {
    expect(await clasificar({ label: "persona-molesta", confidence: 0.9 })).toEqual(
      Option.some({ situacion: "persona-molesta" }),
    );
  });

  it("maps 'otra' to no situation", async () => {
    expect(await clasificar({ label: "otra", confidence: 0.9 })).toEqual(
      Option.some({ situacion: null }),
    );
  });

  it("gives nothing with low confidence, so Haiku decides", async () => {
    expect(await clasificar({ label: "agresion", confidence: 0.59 })).toEqual(Option.none());
  });

  it("gives nothing when Jev fails", async () => {
    expect(await clasificar()).toEqual(Option.none());
  });
});
