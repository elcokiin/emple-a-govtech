import {
  AnalizadorSentimientoRespaldoLive,
  Asistente,
  AsistenteConfig,
  RegistroConsultasMcpMemoriaLive,
  leerConfiguracionAsistente,
} from "@govtech/asistente";
import { DecisionEnrutamiento } from "@govtech/domain/asistente";
import { apiRoutes } from "@govtech/domain/routes";
import { textoDeAviso } from "@govtech/utils";
import {
  AvisosStoreLive,
  CatarsisStoreMemoriaLive,
  WhatsApp,
  WhatsAppConfig,
  leerConfiguracionWhatsApp,
} from "@govtech/whatsapp";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";
import { ChatCopilotoSinUso } from "./chat-copiloto-sin-uso.ts";

const TELEFONO = "+573001234567";
const SECRETO = "secreto-de-prueba";
const TOKEN = "token-de-prueba";

const llamadas: Array<{
  readonly tipo: string;
  readonly destinatario: string;
  readonly texto: string;
}> = [];
const preguntas: Array<string> = [];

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
});

const deps = Layer.mergeAll(
  ChatCopilotoSinUso,
  Layer.succeed(
    WhatsAppConfig,
    leerConfiguracionWhatsApp({
      KAPSO_API_KEY: "llave-de-prueba",
      KAPSO_PHONE_NUMBER_ID: "1447526541786355",
      KAPSO_WEBHOOK_SECRET: SECRETO,
      AVISOS_TOKEN: TOKEN,
    }),
  ),
  AvisosStoreLive,
  CatarsisStoreMemoriaLive,
  WhatsAppTest,
  AnalizadorSentimientoRespaldoLive,
  Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({})),
  RegistroConsultasMcpMemoriaLive,
  Layer.succeed(Asistente, {
    responder: (mensaje) =>
      Effect.sync(() => {
        preguntas.push(mensaje);
        return `Respuesta del modelo: ${mensaje}`;
      }),
    responderConRuta: (mensaje) =>
      Effect.sync(() => {
        preguntas.push(mensaje);
        return {
          respuesta: `Respuesta del modelo: ${mensaje}`,
          mensajeSeguimiento: undefined,
          enrutamiento: new DecisionEnrutamiento({
            ruta: "ninguna",
            confianzaRuta: 0.9,
            fuentesRequeridas: [],
            probabilidadCatalogo: 0.1,
            probabilidadDatosOficiales: 0.1,
            probabilidadWeb: 0.1,
            enviarSeguimiento: false,
            origen: "respaldo",
          }),
        };
      }),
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
  preguntas.length = 0;
  app = createWebHandler(deps);
});

afterEach(async () => {
  await app.dispose();
});

describe("avisos y asistente por WhatsApp", () => {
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
    const respuesta = await webhook(eventoDeTexto("Hola"), "0".repeat(64));

    expect(respuesta.status).toBe(401);
  });

  it("answers inbound WhatsApp messages with the assistant", async () => {
    const respuesta = await webhook(eventoDeTexto("¿Qué hago si alguien llega sin cita?"));

    expect(respuesta.status).toBe(200);
    expect(preguntas).toStrictEqual(["¿Qué hago si alguien llega sin cita?"]);
    expect(llamadas).toContainEqual({
      tipo: "texto",
      destinatario: TELEFONO,
      texto: "Respuesta del modelo: ¿Qué hago si alguien llega sin cita?",
    });
  });

  it("handles a BSUID-only sender and answers with the assistant", async () => {
    const bsuid = "CO.1743254147594953";
    const cuerpo = JSON.stringify({
      message: { id: "wamid.bsuid", type: "text", text: { body: "Hola" } },
      conversation: {
        business_scoped_user_id: bsuid,
        phone_number_id: "1447526541786355",
      },
    });

    const respuesta = await webhook(cuerpo);
    expect(respuesta.status).toBe(200);
    expect(llamadas).toContainEqual({
      tipo: "texto",
      destinatario: bsuid,
      texto: "Respuesta del modelo: Hola",
    });
  });

  it("ignores other events and other phone numbers", async () => {
    await webhook(eventoDeTexto("Hola"), firmar(eventoDeTexto("Hola")), "whatsapp.message.sent");

    const otro = JSON.stringify({
      message: { id: "wamid.otro", type: "text", text: { body: "Hola" } },
      conversation: { phone_number: TELEFONO, phone_number_id: "000000000000000" },
    });
    await webhook(otro);

    expect(llamadas).toHaveLength(0);
    expect(preguntas).toHaveLength(0);
  });

  it("rejects a BSUID-only reminder because there is no stored consent for it", async () => {
    const bsuid = "CO.1743254147594953";
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({ bsuid, enlace: "https://entrenador.example/practica" }),
      { "x-avisos-token": TOKEN },
    );

    expect(respuesta.status).toBe(409);
    expect(llamadas).toHaveLength(0);
  });

  it("sends by BSUID when the phone already opted in", async () => {
    await aceptar();
    const bsuid = "CO.1743254147594953";
    const respuesta = await postJson(
      apiRoutes.avisos,
      JSON.stringify({
        telefono: TELEFONO,
        bsuid,
        enlace: "https://entrenador.example/practica",
      }),
      { "x-avisos-token": TOKEN },
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ destinatario: TELEFONO });
    expect(llamadas).toContainEqual({
      tipo: "recordatorio",
      destinatario: bsuid,
      texto: textoDeAviso("https://entrenador.example/practica"),
    });
  });
});
