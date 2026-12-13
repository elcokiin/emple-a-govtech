import { AsistenteNoConfigurado, RespuestaAsistente } from "@govtech/domain/asistente";
import { apiRoutes } from "@govtech/domain/routes";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { afterAll, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";
import { AvisoConfig, leerConfiguracion } from "../src/avisos/config.ts";
import { AvisosStoreLive } from "../src/avisos/store.ts";
import { WhatsApp } from "../src/avisos/whatsapp.ts";
import { Asistente, AsistenteLive } from "../src/asistente/cliente.ts";
import { AsistenteConfig, leerConfiguracionAsistente } from "../src/asistente/config.ts";

const preguntas: string[] = [];

const WhatsAppTest = Layer.succeed(WhatsApp, {
  enviarRecordatorio: () => Effect.succeed("wamid.recordatorio"),
  enviarTexto: () => Effect.succeed("wamid.texto"),
  enviarConfirmacionDeBaja: () => Effect.succeed("wamid.baja"),
});

const AsistenteTest = Layer.succeed(Asistente, {
  responder: (mensaje) =>
    Effect.sync(() => {
      preguntas.push(mensaje);
      return "Primero escuche, luego explique el paso siguiente.";
    }),
});

const deps = Layer.mergeAll(
  Layer.succeed(AvisoConfig, leerConfiguracion({})),
  AvisosStoreLive,
  WhatsAppTest,
  Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({})),
  AsistenteTest,
);

/** Same graph, but the real model client with no key configured. */
const depsSinLlave = Layer.mergeAll(
  Layer.succeed(AvisoConfig, leerConfiguracion({})),
  AvisosStoreLive,
  WhatsAppTest,
  AsistenteLive.pipe(
    Layer.provideMerge(Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({}))),
  ),
);

const app = createWebHandler(deps);
const appSinLlave = createWebHandler(depsSinLlave);

const send = (handler: typeof app, path: string, init?: RequestInit) =>
  handler.handler(new Request(`http://localhost${path}`, init), Context.empty());

const enviarPregunta = (body: string) =>
  send(app, apiRoutes.asistente, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });

afterAll(async () => {
  await app.dispose();
  await appSinLlave.dispose();
});

describe("Asistente", () => {
  it("answers with the text the model returned", async () => {
    const response = await enviarPregunta(
      JSON.stringify({ mensaje: "¿Qué le digo a alguien molesto?" }),
    );

    expect(response.status).toBe(200);
    const contestacion = Schema.decodeUnknownSync(RespuestaAsistente)(await response.json());
    expect(contestacion.respuesta).toBe("Primero escuche, luego explique el paso siguiente.");
    expect(contestacion.modelo).toBe("asistente");
    expect(preguntas).toContain("¿Qué le digo a alguien molesto?");
  });

  it("rejects an empty question", async () => {
    const response = await enviarPregunta(JSON.stringify({ mensaje: "" }));

    expect(response.status).toBe(400);
  });

  it("returns 503 when the model key is missing", async () => {
    const response = await send(appSinLlave, apiRoutes.asistente, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mensaje: "¿Qué le digo?" }),
    });

    expect(response.status).toBe(503);
    const cuerpo: unknown = await response.json();
    const error = Schema.decodeUnknownSync(AsistenteNoConfigurado)(cuerpo);
    expect(error.motivo).toContain("AZURE_FOUNDRY_API_KEY");
  });
});
