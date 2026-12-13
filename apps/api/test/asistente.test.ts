import {
  AnalizadorSentimientoRespaldoLive,
  Asistente,
  AsistenteConfig,
  AsistenteLive,
  RegistroConsultasMcp,
  RegistroConsultasMcpMemoriaLive,
  crearRegistroConsultasMcpEnMemoria,
  leerConfiguracionAsistente,
} from "@govtech/asistente";
import {
  AsistenteNoConfigurado,
  DecisionEnrutamiento,
  EstadisticasFuentesAsistente,
  RespuestaAsistente,
} from "@govtech/domain/asistente";
import { apiRoutes } from "@govtech/domain/routes";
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
import * as Schema from "effect/Schema";
import { afterAll, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";
import { ChatCopilotoSinUso } from "./chat-copiloto-sin-uso.ts";

const preguntas: string[] = [];

const WhatsAppTest = Layer.succeed(WhatsApp, {
  enviarRecordatorio: () => Effect.succeed("wamid.recordatorio"),
  enviarTexto: () => Effect.succeed("wamid.texto"),
});

const AsistenteTest = Layer.succeed(Asistente, {
  responder: (mensaje) =>
    Effect.sync(() => {
      preguntas.push(mensaje);
      return "Primero escuche, luego explique el paso siguiente.";
    }),
  responderConRuta: (mensaje) =>
    Effect.sync(() => {
      preguntas.push(mensaje);
      const quierePracticar = mensaje.toLowerCase().includes("practicar");
      return {
        respuesta: "Primero escuche, luego explique el paso siguiente.",
        mensajeSeguimiento: quierePracticar
          ? "Si quieres practicar en caliente con un ciudadano simulado, puedes hacerlo aquí: https://cuidadores.example/?vista=practicar"
          : undefined,
        enrutamiento: new DecisionEnrutamiento({
          ruta: quierePracticar ? "practicar" : "ninguna",
          confianzaRuta: 0.91,
          fuentesRequeridas: quierePracticar ? [] : ["catalogo"],
          probabilidadCatalogo: quierePracticar ? 0.1 : 0.88,
          probabilidadDatosOficiales: 0.1,
          probabilidadWeb: 0.05,
          enviarSeguimiento: quierePracticar,
          origen: "jev",
          modelo: "jev-latest",
        }),
      };
    }),
});

const registroPruebas = crearRegistroConsultasMcpEnMemoria();

const deps = Layer.mergeAll(
  Layer.succeed(WhatsAppConfig, leerConfiguracionWhatsApp({})),
  AvisosStoreLive,
  CatarsisStoreMemoriaLive,
  WhatsAppTest,
  AnalizadorSentimientoRespaldoLive,
  Layer.succeed(
    AsistenteConfig,
    leerConfiguracionAsistente({ CROMA_API_KEY: "croma_test_clave_demo" }),
  ),
  Layer.succeed(RegistroConsultasMcp, registroPruebas),
  AsistenteTest,
  ChatCopilotoSinUso,
);

/** Same graph, but the real model client with no key configured. */
const depsSinLlave = Layer.mergeAll(
  ChatCopilotoSinUso,
  Layer.succeed(WhatsAppConfig, leerConfiguracionWhatsApp({})),
  AvisosStoreLive,
  CatarsisStoreMemoriaLive,
  WhatsAppTest,
  AnalizadorSentimientoRespaldoLive,
  AsistenteLive.pipe(
    Layer.provideMerge(Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({}))),
    Layer.provideMerge(RegistroConsultasMcpMemoriaLive),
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
  it("answers with the text the model returned and includes Jev routing metadata", async () => {
    const response = await enviarPregunta(
      JSON.stringify({ mensaje: "¿Qué le digo a alguien molesto?" }),
    );

    expect(response.status).toBe(200);
    const contestacion = Schema.decodeUnknownSync(RespuestaAsistente)(await response.json());
    expect(contestacion.respuesta).toBe("Primero escuche, luego explique el paso siguiente.");
    expect(contestacion.modelo).toBe("asistente");
    expect(contestacion.enrutamiento?.origen).toBe("jev");
    expect(contestacion.enrutamiento?.fuentesRequeridas).toStrictEqual(["catalogo"]);
    expect(contestacion.mensajeSeguimiento).toBeUndefined();
    expect(preguntas).toContain("¿Qué le digo a alguien molesto?");

    const practicaResp = await enviarPregunta(
      JSON.stringify({ mensaje: "Quiero practicar en caliente con un ciudadano molesto" }),
    );
    expect(practicaResp.status).toBe(200);
    const practica = Schema.decodeUnknownSync(RespuestaAsistente)(await practicaResp.json());
    expect(practica.enrutamiento?.ruta).toBe("practicar");
    expect(practica.mensajeSeguimiento).toContain("?vista=practicar");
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

  it("exposes aggregated database usage statistics for admin charts", async () => {
    await Effect.runPromise(
      registroPruebas.registrar({
        servidor: "croma",
        fuente: "Trámites SUIT",
        herramienta: "suit_procedures_search",
        exitosa: true,
        duracionMs: 120,
        consultadoEn: "2026-12-13T10:00:00.000Z",
      }),
    );

    const response = await send(app, apiRoutes.asistenteFuentes);
    expect(response.status).toBe(200);
    const estadisticas = Schema.decodeUnknownSync(EstadisticasFuentesAsistente)(
      await response.json(),
    );

    expect(estadisticas.cromaConectado).toBe(true);
    expect(estadisticas.modoCroma).toBe("code-mode");
    expect(estadisticas.totalConsultas).toBe(1);
    expect(estadisticas.totalExitosas).toBe(1);
    expect(estadisticas.fuentes[0]?.fuente).toBe("Trámites SUIT");
    expect(estadisticas.fuentes[0]?.herramientas[0]?.herramienta).toBe("suit_procedures_search");
  });
});
