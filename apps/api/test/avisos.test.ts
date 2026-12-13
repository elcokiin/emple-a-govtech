import { AvisoConfig, leerConfiguracion } from "../src/avisos/config.ts";
import { AvisosStoreLive } from "../src/avisos/store.ts";
import { WhatsApp } from "../src/avisos/whatsapp.ts";
import { Asistente } from "../src/asistente/cliente.ts";
import { AsistenteConfig, leerConfiguracionAsistente } from "../src/asistente/config.ts";
import { apiRoutes } from "@govtech/domain/routes";
import { textoDeAviso, textoDeBaja } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";

const TELEFONO = "+573001234567";
const SECRETO = "secreto-de-prueba";
const TOKEN = "token-de-prueba";
const PRACTICA = "https://entrenador.example/practica";

const llamadas: Array<{
  readonly tipo: string;
  readonly destinatario: string;
  readonly texto: string;
}> = [];

const WhatsAppTest = Layer.succeed(WhatsApp, {
  enviarRecordatorio: (destinatario, enlace) =>
    Effect.sync(() => {
      llamadas.push({
        tipo: "recordatorio",
        destinatario: destinatario.bsuid ?? destinatario.telefono ?? "",
        texto: textoDeAviso(enlace),
      });
      return "wamid.recordatorio";
    }),
  enviarTexto: (destinatario, cuerpo) =>
    Effect.sync(() => {
      llamadas.push({
        tipo: "texto",
        destinatario: destinatario.bsuid ?? destinatario.telefono ?? "",
        texto: cuerpo,
      });
      return "wamid.texto";
    }),
  enviarConfirmacionDeBaja: (destinatario) =>
    Effect.sync(() => {
      llamadas.push({
        tipo: "baja",
        destinatario: destinatario.bsuid ?? destinatario.telefono ?? "",
        texto: textoDeBaja(),
      });
      return "wamid.baja";
    }),
});

const deps = Layer.mergeAll(
  Layer.succeed(
    AvisoConfig,
    leerConfiguracion({
      KAPSO_API_KEY: "llave-de-prueba",
      KAPSO_PHONE_NUMBER_ID: "1447526541786355",
      KAPSO_WEBHOOK_SECRET: SECRETO,
      AVISOS_TOKEN: TOKEN,
      PRACTICA_URL: PRACTICA,
    }),
  ),
  AvisosStoreLive,
  WhatsAppTest,
  Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({})),
  Layer.succeed(Asistente, {
    responder: () => Effect.succeed("respuesta de prueba"),
  }),
);

let app: ReturnType<typeof createWebHandler>;

const send = (path: string, init?: RequestInit) =>
  app.handler(new Request(`http://localhost${path}`, init), Context.empty());

const postJson = (path: string, body: string, headers: Record<string, string> = {}) =>
  send(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });

const firmar = (cuerpo: string) => createHmac("sha256", SECRETO).update(cuerpo).digest("hex");

const eventoDeTexto = (texto: string) =>
  JSON.stringify({
    message: { id: "wamid.entrante", type: "text", text: { body: texto } },
    conversation: { phone_number: TELEFONO, phone_number_id: "1447526541786355" },
  });

const webhook = (cuerpo: string, firma = firmar(cuerpo), evento = "whatsapp.message.received") =>
  send(apiRoutes.kapsoWebhook, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-webhook-signature": firma,
      "x-webhook-event": evento,
    },
    body: cuerpo,
  });

const aceptar = () =>
  postJson(apiRoutes.avisosPreferencia, JSON.stringify({ telefono: TELEFONO, acepta: true }));

beforeEach(() => {
  llamadas.length = 0;
  app = createWebHandler(deps);
});

afterEach(async () => {
  await app.dispose();
});

describe("avisos por WhatsApp", () => {
  it("stores the opt-in and returns the stored state", async () => {
    const preferencia = await aceptar();
    expect(preferencia.status).toBe(200);

    const estado = await send(apiRoutes.avisosEstado(TELEFONO));
    expect(estado.status).toBe(200);
    expect(await estado.json()).toMatchObject({ telefono: TELEFONO, acepta: true });
  });

  it("returns 404 when the number never chose", async () => {
    const estado = await send(apiRoutes.avisosEstado("+573009999999"));

    expect(estado.status).toBe(404);
  });

  it("rejects a number without the country code", async () => {
    const respuesta = await postJson(
      apiRoutes.avisosPreferencia,
      JSON.stringify({ telefono: "3001234567", acepta: true }),
    );

    expect(respuesta.status).toBe(400);
  });

  it("does not send without an explicit yes", async () => {
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ telefono: TELEFONO, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": TOKEN },
    );

    expect(respuesta.status).toBe(409);
    expect(llamadas).toHaveLength(0);
  });

  it("does not send with a wrong server token", async () => {
    await aceptar();
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ telefono: TELEFONO, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": "otro" },
    );

    expect(respuesta.status).toBe(401);
    expect(llamadas).toHaveLength(0);
  });

  it("sends the practice link once the number opted in", async () => {
    await aceptar();
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ telefono: TELEFONO, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": TOKEN },
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({
      destinatario: TELEFONO,
      id: "wamid.recordatorio",
    });
    expect(llamadas).toContainEqual({
      tipo: "recordatorio",
      destinatario: TELEFONO,
      texto: textoDeAviso("https://entrenador.example/practica"),
    });
  });

  it("rejects a webhook with a wrong signature before parsing", async () => {
    const respuesta = await webhook(eventoDeTexto("SALIR"), "0".repeat(64));

    expect(respuesta.status).toBe(401);
  });

  it("turns SALIR into a stored opt-out and confirms it", async () => {
    await aceptar();
    const respuesta = await webhook(eventoDeTexto("SALIR"));

    expect(respuesta.status).toBe(200);
    const estado = await send(apiRoutes.avisosEstado(TELEFONO));
    expect(await estado.json()).toMatchObject({ acepta: false });
    expect(llamadas).toContainEqual({
      tipo: "baja",
      destinatario: TELEFONO,
      texto: textoDeBaja(),
    });
  });

  it("normalizes a sender without the plus sign before storing the opt-out", async () => {
    await aceptar();
    const cuerpo = JSON.stringify({
      message: { id: "wamid.sin-mas", type: "text", text: { body: "SALIR" } },
      conversation: { phone_number: "573001234567", phone_number_id: "1447526541786355" },
    });

    await webhook(cuerpo);

    const estado = await send(apiRoutes.avisosEstado(TELEFONO));
    expect(await estado.json()).toMatchObject({ acepta: false });
  });

  it("answers a normal reply with the practice link", async () => {
    await aceptar();

    await webhook(eventoDeTexto("Gracias, ya practico"));

    expect(llamadas).toContainEqual({
      tipo: "texto",
      destinatario: TELEFONO,
      texto: textoDeAviso(PRACTICA),
    });
  });

  it("ignores other events", async () => {
    await aceptar();

    await webhook(eventoDeTexto("SALIR"), firmar(eventoDeTexto("SALIR")), "whatsapp.message.sent");

    const estado = await send(apiRoutes.avisosEstado(TELEFONO));
    expect(await estado.json()).toMatchObject({ acepta: true });
    expect(llamadas).toHaveLength(0);
  });

  it("ignores a message from a different phone number", async () => {
    await aceptar();
    const cuerpo = JSON.stringify({
      message: { id: "wamid.otro", type: "text", text: { body: "SALIR" } },
      conversation: { phone_number: TELEFONO, phone_number_id: "000000000000000" },
    });

    await webhook(cuerpo);

    const estado = await send(apiRoutes.avisosEstado(TELEFONO));
    expect(await estado.json()).toMatchObject({ acepta: true });
  });

  it("handles a BSUID-only sender, stores the opt-out and confirms by BSUID", async () => {
    const bsuid = "CO.1743254147594953";
    const cuerpo = JSON.stringify({
      message: { id: "wamid.bsuid", type: "text", text: { body: "SALIR" } },
      conversation: {
        business_scoped_user_id: bsuid,
        phone_number_id: "1447526541786355",
      },
    });

    const respuesta = await webhook(cuerpo);
    expect(respuesta.status).toBe(200);

    expect(llamadas).toContainEqual({
      tipo: "baja",
      destinatario: bsuid,
      texto: textoDeBaja(),
    });

    const envio = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ bsuid, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": TOKEN },
    );

    expect(envio.status).toBe(409);
  });

  it("sends by BSUID when the internal token authorizes it", async () => {
    const bsuid = "CO.1743254147594953";
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ bsuid, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": TOKEN },
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ destinatario: bsuid });
    expect(llamadas).toContainEqual({
      tipo: "recordatorio",
      destinatario: bsuid,
      texto: textoDeAviso("https://entrenador.example/practica"),
    });
  });
});
