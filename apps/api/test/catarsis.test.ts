import {
  AnalizadorSentimientoRespaldoLive,
  Asistente,
  AsistenteConfig,
  RegistroConsultasMcpMemoriaLive,
  leerConfiguracionAsistente,
} from "@govtech/asistente";
import { BaseDatosLocal, CatarsisServicio, CatarsisServicioLive } from "@govtech/catalogo";
import { DecisionEnrutamiento } from "@govtech/domain/asistente";
import {
  AsignacionTelefono,
  CatarsisBorrada,
  CatarsisMia,
  ResumenSentimientosCatarsis,
} from "@govtech/domain/catarsis";
import { apiRoutes, catalogoRoutes } from "@govtech/domain/routes";
import {
  AvisosStoreLive,
  CatarsisStore,
  WhatsApp,
  WhatsAppConfig,
  leerConfiguracionWhatsApp,
} from "@govtech/whatsapp";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiLive } from "../src/app.ts";
import { ChatCopilotoSinUso } from "./chat-copiloto-sin-uso.ts";
import { ConfigConsola } from "../src/catalogo.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

const SECRETO = "secreto-catarsis-e2e";
const TELEFONO = "+573005551234";

const mensajesEnviados: Array<{ readonly tipo: string; readonly texto: string }> = [];

const WhatsAppTest = Layer.succeed(WhatsApp, {
  enviarRecordatorio: () => Effect.succeed("wamid.rec"),
  enviarTexto: (_destinatario, texto) =>
    Effect.sync(() => {
      mensajesEnviados.push({ tipo: "texto", texto });
      return "wamid.txt";
    }),
  enviarBotones: (_destinatario, texto) =>
    Effect.sync(() => {
      mensajesEnviados.push({ tipo: "botones", texto });
      return "wamid.btn";
    }),
});

const CatarsisSqlPrueba = Layer.effect(
  CatarsisStore,
  Effect.gen(function* () {
    const servicio = yield* CatarsisServicio;
    return {
      guardarPendiente: (entrada) => servicio.guardarPendiente(entrada).pipe(Effect.orDie),
      obtenerPendiente: (identidad) => servicio.obtenerPendiente(identidad).pipe(Effect.orDie),
      tieneConsentimientoAutorizado: (identidad, telefono) =>
        servicio.tieneConsentimientoAutorizado(identidad, telefono).pipe(Effect.orDie),
      registrarConsentimiento: (identidad, telefono, autorizado) =>
        servicio.registrarConsentimiento(identidad, telefono, autorizado).pipe(Effect.orDie),
      registrarInteraccion: (entrada) =>
        servicio.registrarInteraccionWhatsapp(entrada).pipe(Effect.orDie),
      autorizar: (id, analisis) => servicio.autorizar(id, analisis).pipe(Effect.orDie),
      rechazar: (id) => servicio.rechazar(id).pipe(Effect.orDie),
    };
  }),
).pipe(Layer.provide(CatarsisServicioLive));

const depsApi = Layer.mergeAll(
  ChatCopilotoSinUso,
  Layer.succeed(
    WhatsAppConfig,
    leerConfiguracionWhatsApp({
      KAPSO_API_KEY: "llave-prueba",
      KAPSO_PHONE_NUMBER_ID: "1447526541786355",
      KAPSO_WEBHOOK_SECRET: SECRETO,
      APP_WEB_URL: "https://cuidadores.example",
    }),
  ),
  AvisosStoreLive,
  CatarsisSqlPrueba,
  WhatsAppTest,
  AnalizadorSentimientoRespaldoLive,
  Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({})),
  RegistroConsultasMcpMemoriaLive,
  Layer.succeed(Asistente, {
    responder: () => Effect.succeed("Respuesta de apoyo."),
    responderConRuta: () =>
      Effect.succeed({
        respuesta: "Respuesta de apoyo.",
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
      }),
  }),
);

const servidor = crearServidor(
  conSemilla(BaseDatosLocal()),
  Layer.succeed(ConfigConsola, ConfigConsola.of({ usuariosPrueba: true })),
  undefined,
  undefined,
  Layer.empty,
  createApiLive(depsApi),
);

const firmar = (cuerpo: string) => createHmac("sha256", SECRETO).update(cuerpo).digest("hex");

const pedir = (
  metodo: string,
  ruta: string,
  usuario: "revisor" | "cuidador",
  cuerpo?: typeof AsignacionTelefono.Encoded,
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json", "x-usuario-prueba": usuario });
  const init: RequestInit = { method: metodo, headers };
  if (cuerpo !== undefined) {
    init.body = JSON.stringify(cuerpo);
  }
  return servidor.handler(new Request(`http://localhost${ruta}`, init), Context.empty());
};

const webhook = (cuerpo: string): Promise<Response> =>
  servidor.handler(
    new Request(`http://localhost${apiRoutes.kapsoWebhook}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": firmar(cuerpo),
        "x-webhook-event": "whatsapp.message.received",
      },
      body: cuerpo,
    }),
    Context.empty(),
  );

beforeAll(async () => {
  await pedir("GET", catalogoRoutes.ejes, "cuidador");
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("flujo completo de catarsis por WhatsApp -> PostgreSQL -> consola de sentimientos", () => {
  it("vincula teléfono, transcribe audio, pide consentimiento, analiza y expone solo agregados", async () => {
    // 1. El servidor vincula su número de WhatsApp
    const vinculado = await pedir("PUT", catalogoRoutes.miRutaTelefono, "cuidador", {
      telefono: TELEFONO,
    });
    expect(vinculado.status).toBe(200);
    expect(Schema.decodeUnknownSync(AsignacionTelefono)(await vinculado.json()).telefono).toBe(
      TELEFONO,
    );

    // 2. Envía una nota de voz que Kapso ya transcribió
    const resAudio = await webhook(
      JSON.stringify({
        message: {
          id: "wamid.audio.e2e.1",
          type: "audio",
          kapso: {
            transcript: {
              text: "Hoy me sentí muy cansado y agotado en la ventanilla, mi cédula 1020304050.",
            },
          },
        },
        conversation: { phone_number: TELEFONO, phone_number_id: "1447526541786355" },
      }),
    );
    expect(resAudio.status).toBe(200);
    expect(mensajesEnviados.some((item) => item.tipo === "botones")).toBe(true);

    // 3. El servidor responde "sip" para autorizar el análisis de sentimiento
    const resSi = await webhook(
      JSON.stringify({
        message: {
          id: "wamid.si.e2e.1",
          type: "text",
          text: { body: "sip" },
        },
        conversation: { phone_number: TELEFONO, phone_number_id: "1447526541786355" },
      }),
    );
    expect(resSi.status).toBe(200);

    // 4. El servidor ve su propia catarsis (con la cédula oculta) y el análisis en Mi Ruta
    const resMias = await pedir("GET", catalogoRoutes.miRutaCatarsis, "cuidador");
    expect(resMias.status).toBe(200);
    const mias = Schema.decodeUnknownSync(Schema.Array(CatarsisMia))(await resMias.json());
    expect(mias).toHaveLength(1);
    const catarsis = mias[0];
    expect(catarsis?.estadoConsentimiento).toBe("autorizado");
    expect(catarsis?.transcripcion).not.toContain("1020304050");
    expect(catarsis?.analisis?.sentimiento).toBe("negativo");

    // 5. El equipo entrenador/admin consulta sentimientos agregados; el cuidador recibe 403
    expect((await pedir("GET", catalogoRoutes.consolaSentimientos, "cuidador")).status).toBe(403);
    const resSentimientos = await pedir("GET", catalogoRoutes.consolaSentimientos, "revisor");
    expect(resSentimientos.status).toBe(200);
    const resumen = Schema.decodeUnknownSync(ResumenSentimientosCatarsis)(
      await resSentimientos.json(),
    );
    expect(resumen.totalRecibidas).toBe(1);
    expect(resumen.totalAutorizadas).toBe(1);
    expect(resumen.totalVinculadasServidor).toBe(1);
    // Menos de 5 respuestas autorizadas -> distribución oculta por regla 1
    expect(resumen.sentimientos).toBeNull();

    // 6. El servidor puede borrar su propia catarsis en cualquier momento
    const resBorrar = await pedir(
      "DELETE",
      `${catalogoRoutes.miRutaCatarsis}/${catarsis?.id ?? ""}`,
      "cuidador",
    );
    expect(resBorrar.status).toBe(200);
    expect(Schema.decodeUnknownSync(CatarsisBorrada)(await resBorrar.json()).borrada).toBe(true);

    // 7. Como este usuario ya autorizó antes, una segunda catarsis por voz se analiza sin volver a pedir botones
    const enviadosAntesSegunda = mensajesEnviados.length;
    const resSegundaCatarsis = await webhook(
      JSON.stringify({
        message: {
          id: "wamid.audio.e2e.2",
          type: "audio",
          kapso: {
            transcript: {
              text: "Hoy me sentí tranquilo y satisfecho porque pude orientar a todas las familias.",
            },
          },
        },
        conversation: { phone_number: TELEFONO, phone_number_id: "1447526541786355" },
      }),
    );
    expect(resSegundaCatarsis.status).toBe(200);
    const enviadosSegunda = mensajesEnviados.slice(enviadosAntesSegunda);
    expect(enviadosSegunda.some((item) => item.tipo === "botones")).toBe(false);
    expect(enviadosSegunda.some((item) => item.texto.includes("Recibí tu nota de voz"))).toBe(true);

    const miasDespuesSegunda = Schema.decodeUnknownSync(Schema.Array(CatarsisMia))(
      await (await pedir("GET", catalogoRoutes.miRutaCatarsis, "cuidador")).json(),
    );
    expect(miasDespuesSegunda).toHaveLength(1);
    expect(miasDespuesSegunda[0]?.estadoConsentimiento).toBe("autorizado");
    expect(miasDespuesSegunda[0]?.analisis?.sentimiento).toBe("positivo");

    // 8. Una nota de voz con consulta operativa normal va al asistente y NO se registra como catarsis
    const enviadosAntesConsulta = mensajesEnviados.length;
    const resAudioConsulta = await webhook(
      JSON.stringify({
        message: {
          id: "wamid.audio.e2e.consulta.1",
          type: "audio",
          kapso: {
            transcript: {
              text: "Si la persona no tiene documento de identidad físico y tampoco se acuerda del número de la cédula, ¿cómo le hago? ¿Qué hago?",
            },
          },
        },
        conversation: { phone_number: TELEFONO, phone_number_id: "1447526541786355" },
      }),
    );
    expect(resAudioConsulta.status).toBe(200);
    const enviadosConsulta = mensajesEnviados.slice(enviadosAntesConsulta);
    expect(enviadosConsulta).toHaveLength(1);
    expect(enviadosConsulta[0]?.tipo).toBe("texto");
    expect(enviadosConsulta[0]?.texto).toBe("Respuesta de apoyo.");

    const miasDespuesConsulta = Schema.decodeUnknownSync(Schema.Array(CatarsisMia))(
      await (await pedir("GET", catalogoRoutes.miRutaCatarsis, "cuidador")).json(),
    );
    expect(miasDespuesConsulta).toHaveLength(1);
  });
});
