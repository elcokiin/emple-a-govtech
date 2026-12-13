import {
  AnalizadorSentimiento,
  AnalizadorSentimientoRespaldoLive,
  Asistente,
  TARJETA_AYUDA_URGENTE_WHATSAPP,
} from "@govtech/asistente";
import { DecisionEnrutamiento, type RutaServidor } from "@govtech/domain/asistente";
import { AvisoNoEnviado } from "@govtech/domain/avisos";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  BOTON_CATARSIS_NO,
  BOTON_CATARSIS_SI,
  CatarsisStore,
  WhatsApp,
  WhatsAppConfig,
  crearAlmacenCatarsisMemoria,
  leerConfiguracionWhatsApp,
  procesarWebhookKapso,
} from "../src/index.ts";

const SECRETO = "secreto-de-prueba";
const TELEFONO = "+573001234567";
const PHONE_NUMBER_ID = "1447526541786355";

const envios: Array<{ readonly destinatario: string; readonly texto: string }> = [];
const preguntas: Array<string> = [];
let fallarSeguimiento = false;
let almacenCatarsis = crearAlmacenCatarsisMemoria(
  new Map([[TELEFONO, { cuidadorId: "servidor-1", entidadCodigo: "SG" }]]),
);

const firmar = (cuerpo: string) => createHmac("sha256", SECRETO).update(cuerpo).digest("hex");

interface ConversacionPrueba {
  phone_number_id: string;
  phone_number?: string;
  business_scoped_user_id?: string;
}

const eventoTexto = (
  texto: string,
  extra: {
    readonly phone_number?: string;
    readonly business_scoped_user_id?: string;
    readonly phone_number_id?: string;
  } = {},
) => {
  const conversation: ConversacionPrueba = {
    phone_number_id: extra.phone_number_id ?? PHONE_NUMBER_ID,
  };
  if (extra.phone_number !== undefined) {
    conversation.phone_number = extra.phone_number;
  }
  if (extra.business_scoped_user_id !== undefined) {
    conversation.business_scoped_user_id = extra.business_scoped_user_id;
  }
  return JSON.stringify({
    message: { id: "wamid.1", type: "text", text: { body: texto } },
    conversation,
  });
};

const decisionPrueba = (ruta: RutaServidor, enviarSeguimiento: boolean) =>
  new DecisionEnrutamiento({
    ruta,
    confianzaRuta: 0.9,
    fuentesRequeridas: [],
    probabilidadCatalogo: 0.1,
    probabilidadDatosOficiales: 0.1,
    probabilidadWeb: 0.1,
    enviarSeguimiento,
    origen: "jev",
    modelo: "jev-latest",
  });

const crearDeps = () =>
  Layer.mergeAll(
    Layer.succeed(
      WhatsAppConfig,
      leerConfiguracionWhatsApp({
        KAPSO_API_KEY: "llave",
        KAPSO_PHONE_NUMBER_ID: PHONE_NUMBER_ID,
        KAPSO_WEBHOOK_SECRET: SECRETO,
        APP_WEB_URL: "https://cuidadores.example",
      }),
    ),
    Layer.succeed(CatarsisStore, almacenCatarsis),
    AnalizadorSentimientoRespaldoLive,
    Layer.succeed(WhatsApp, {
      enviarRecordatorio: () => Effect.succeed("wamid.recordatorio"),
      enviarTexto: (destinatario, cuerpo) => {
        if (fallarSeguimiento && cuerpo.includes("?vista=")) {
          return Effect.fail(
            new AvisoNoEnviado({ motivo: "Kapso rechazó el mensaje de seguimiento." }),
          );
        }
        return Effect.sync(() => {
          envios.push({
            destinatario: destinatario.bsuid ?? destinatario.telefono ?? "",
            texto: cuerpo,
          });
          return "wamid.texto";
        });
      },
    }),
    Layer.succeed(Asistente, {
      responder: (mensaje) =>
        Effect.sync(() => {
          preguntas.push(mensaje);
          return `Respuesta IA para: ${mensaje}`;
        }),
      responderConRuta: (mensaje) =>
        Effect.sync(() => {
          preguntas.push(mensaje);
          if (mensaje.toLowerCase().includes("practicar")) {
            return {
              respuesta: `Respuesta IA para: ${mensaje}`,
              mensajeSeguimiento:
                "Si quieres practicar en caliente con un ciudadano simulado, puedes hacerlo aquí: https://cuidadores.example/?vista=practicar",
              enrutamiento: decisionPrueba("practicar", true),
            };
          }
          if (mensaje.toLowerCase().includes("escuchado")) {
            return {
              respuesta: `Respuesta IA para: ${mensaje}`,
              mensajeSeguimiento:
                "Si quieres un espacio seguro para hacer catarsis y contar cómo te has sentido, entra a Catarsis aquí: https://cuidadores.example/?vista=catarsis",
              enrutamiento: decisionPrueba("catarsis", true),
            };
          }
          return {
            respuesta: `Respuesta IA para: ${mensaje}`,
            mensajeSeguimiento: undefined,
            enrutamiento: decisionPrueba("ninguna", false),
          };
        }),
    }),
  );

let deps = crearDeps();

beforeEach(() => {
  envios.length = 0;
  preguntas.length = 0;
  fallarSeguimiento = false;
  almacenCatarsis = crearAlmacenCatarsisMemoria(
    new Map([[TELEFONO, { cuidadorId: "servidor-1", entidadCodigo: "SG" }]]),
  );
  deps = crearDeps();
});

describe("procesarWebhookKapso", () => {
  it("rejects an invalid signature before parsing", async () => {
    const cuerpo = eventoTexto("Hola", { phone_number: TELEFONO });
    const error = await Effect.runPromise(
      Effect.flip(
        procesarWebhookKapso({
          cuerpo,
          firma: "0".repeat(64),
          evento: "whatsapp.message.received",
        }),
      ).pipe(Effect.provide(deps)),
    );

    expect(error._tag).toBe("FirmaInvalida");
    expect(envios).toHaveLength(0);
  });

  it("answers inbound messages with the assistant", async () => {
    const cuerpo = eventoTexto("¿Cómo atiendo a alguien sin cita?", {
      phone_number: "573001234567",
    });
    const resultado = await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo,
        firma: firmar(cuerpo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(resultado).toStrictEqual({ ok: true });
    expect(preguntas).toStrictEqual(["¿Cómo atiendo a alguien sin cita?"]);
    expect(envios).toStrictEqual([
      {
        destinatario: TELEFONO,
        texto: "Respuesta IA para: ¿Cómo atiendo a alguien sin cita?",
      },
    ]);
  });

  it("sends a second WhatsApp message when the router detects simulator practice or Catarsis", async () => {
    const cuerpoPracticar = eventoTexto("Quiero practicar en caliente con un ciudadano molesto", {
      phone_number: "573001234567",
    });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: cuerpoPracticar,
        firma: firmar(cuerpoPracticar),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios).toStrictEqual([
      {
        destinatario: TELEFONO,
        texto: "Respuesta IA para: Quiero practicar en caliente con un ciudadano molesto",
      },
      {
        destinatario: TELEFONO,
        texto:
          "Si quieres practicar en caliente con un ciudadano simulado, puedes hacerlo aquí: https://cuidadores.example/?vista=practicar",
      },
    ]);

    envios.length = 0;

    const cuerpoCatarsis = eventoTexto("Hoy necesito sentirme escuchado", {
      phone_number: "573001234567",
    });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: cuerpoCatarsis,
        firma: firmar(cuerpoCatarsis),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios).toStrictEqual([
      {
        destinatario: TELEFONO,
        texto: "Respuesta IA para: Hoy necesito sentirme escuchado",
      },
      {
        destinatario: TELEFONO,
        texto:
          "Si quieres un espacio seguro para hacer catarsis y contar cómo te has sentido, entra a Catarsis aquí: https://cuidadores.example/?vista=catarsis",
      },
    ]);
  });

  it("keeps the main reply when the follow-up message fails", async () => {
    fallarSeguimiento = true;
    const cuerpo = eventoTexto("Quiero practicar en caliente con un ciudadano molesto", {
      phone_number: "573001234567",
    });

    const resultado = await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo,
        firma: firmar(cuerpo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(resultado).toStrictEqual({ ok: true });
    expect(envios).toStrictEqual([
      {
        destinatario: TELEFONO,
        texto: "Respuesta IA para: Quiero practicar en caliente con un ciudadano molesto",
      },
    ]);
  });

  it("forwards SALIR like any other text", async () => {
    const cuerpo = eventoTexto("SALIR", { phone_number: TELEFONO });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo,
        firma: firmar(cuerpo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toStrictEqual(["SALIR"]);
    expect(envios).toStrictEqual([{ destinatario: TELEFONO, texto: "Respuesta IA para: SALIR" }]);
  });

  it("handles BSUID-only senders and replies by BSUID", async () => {
    const bsuid = "CO.1743254147594953";
    const cuerpo = eventoTexto("Hola", { business_scoped_user_id: bsuid });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo,
        firma: firmar(cuerpo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios).toStrictEqual([{ destinatario: bsuid, texto: "Respuesta IA para: Hola" }]);
  });

  it("replies by BSUID when Kapso sends phone_number as null", async () => {
    const bsuid = "CO.1743254147594953";
    const cuerpo = JSON.stringify({
      message: {
        id: "wamid.null",
        type: "text",
        text: { body: "Hola" },
        kapso: { direction: "inbound", processing_status: "pending" },
      },
      conversation: {
        id: "conv_1",
        phone_number: null,
        phone_number_id: PHONE_NUMBER_ID,
        business_scoped_user_id: bsuid,
        username: "diego_aguirre_tenjo",
      },
      is_new_conversation: false,
      phone_number_id: PHONE_NUMBER_ID,
    });

    const resultado = await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo,
        firma: firmar(cuerpo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(resultado).toStrictEqual({ ok: true });
    expect(envios).toStrictEqual([{ destinatario: bsuid, texto: "Respuesta IA para: Hola" }]);
  });

  it("ignores other events and other phone numbers", async () => {
    const otroEvento = eventoTexto("Hola", { phone_number: TELEFONO });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: otroEvento,
        firma: firmar(otroEvento),
        evento: "whatsapp.message.sent",
      }).pipe(Effect.provide(deps)),
    );

    const otroNumero = eventoTexto("Hola", {
      phone_number: TELEFONO,
      phone_number_id: "000000000000000",
    });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: otroNumero,
        firma: firmar(otroNumero),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toHaveLength(0);
    expect(envios).toHaveLength(0);
  });

  it("saves a redacted Kapso audio transcript as pending catarsis, asks consent, and analyzes sentiment on 'sip'", async () => {
    const audioPayload = JSON.stringify({
      message: {
        id: "wamid.audio.1",
        type: "audio",
        audio: { id: "media_456" },
        kapso: {
          direction: "inbound",
          has_media: true,
          media_url: "https://api.kapso.ai/media/should-be-dropped",
          transcript: {
            text: "Esta semana estuve muy agotado y frustrado, la ciudadana con cédula 1020304050 me gritó.",
          },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioPayload,
        firma: firmar(audioPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toHaveLength(0);
    expect(envios).toHaveLength(1);
    expect(envios[0]?.texto).toContain("catarsis");
    expect(envios[0]?.texto).toContain("niveles de satisfacción");

    // Kapso retry of the exact same audio message ID must not spam a second consent prompt
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioPayload,
        firma: firmar(audioPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );
    expect(envios).toHaveLength(1);

    const guardadas = almacenCatarsis.todos();
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]?.estadoConsentimiento).toBe("pendiente");
    expect(guardadas[0]?.cuidadorId).toBe("servidor-1");
    expect(guardadas[0]?.entidadCodigo).toBe("SG");
    expect(guardadas[0]?.transcripcion).toContain("[documento]");
    expect(guardadas[0]?.transcripcion).not.toContain("1020304050");
    expect(guardadas[0]?.analisis).toBeNull();

    const siPayload = eventoTexto("sip", { phone_number: TELEFONO });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: siPayload,
        firma: firmar(siPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toHaveLength(0);
    expect(envios).toHaveLength(2);
    expect(envios[1]?.texto).toContain("Gracias por autorizarlo");

    const actualizadas = almacenCatarsis.todos();
    expect(actualizadas[0]?.estadoConsentimiento).toBe("autorizado");
    expect(actualizadas[0]?.analisis?.sentimiento).toBe("negativo");
    expect(actualizadas[0]?.analisis?.sensacion).toBe("cargado");
    expect(actualizadas[0]?.analisis?.satisfaccion).toBe("baja");
  });

  it("supports interactive button replies for declining consent without running sentiment analysis", async () => {
    const audioPayload = JSON.stringify({
      message: {
        id: "wamid.audio.2",
        type: "audio",
        kapso: {
          content: "[Audio attached] (voice.ogg)\nTranscript: Hoy me sentí tranquilo y contento.",
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioPayload,
        firma: firmar(audioPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    let analizado = false;
    const depsConEspia = Layer.mergeAll(
      deps,
      Layer.succeed(AnalizadorSentimiento, {
        clasificarTipoAudio: () =>
          Effect.succeed({
            tipo: "catarsis",
            confianza: 0.9,
            origen: "respaldo",
          }),
        analizar: () => {
          analizado = true;
          return Effect.die("No debe analizar si el servidor rechaza");
        },
      }),
    );

    const noButtonPayload = JSON.stringify({
      message: {
        id: "wamid.btn.no",
        type: "interactive",
        interactive: {
          type: "button_reply",
          button_reply: { id: BOTON_CATARSIS_NO, title: "No, solo privada" },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: noButtonPayload,
        firma: firmar(noButtonPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(depsConEspia)),
    );

    expect(analizado).toBe(false);
    expect(almacenCatarsis.todos()[0]?.estadoConsentimiento).toBe("rechazado");
    expect(almacenCatarsis.todos()[0]?.analisis).toBeNull();
    expect(envios[1]?.texto).toContain("solo para ti");
  });

  it("includes the fixed urgent support card immediately for risk/violence audio and allows button consent", async () => {
    const audioUrgente = JSON.stringify({
      message: {
        id: "wamid.audio.3",
        type: "audio",
        kapso: {
          transcript: {
            text: "Un ciudadano me amenazó en la ventanilla y no puedo más, necesito hablar con alguien.",
          },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioUrgente,
        firma: firmar(audioUrgente),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios[0]?.texto).toContain(TARJETA_AYUDA_URGENTE_WHATSAPP);

    const siButton = JSON.stringify({
      message: {
        id: "wamid.btn.si",
        type: "interactive",
        interactive: {
          type: "button_reply",
          button_reply: { id: BOTON_CATARSIS_SI, title: "Sí, autorizo" },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: siButton,
        firma: firmar(siButton),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(almacenCatarsis.todos()[0]?.analisis?.requiereApoyo).toBe(true);
    expect(envios[1]?.texto).toContain(TARJETA_AYUDA_URGENTE_WHATSAPP);
  });

  it("does not hijack unrelated text questions while a catarsis consent is pending and logs the text interaction", async () => {
    const audioPayload = JSON.stringify({
      message: {
        id: "wamid.audio.4",
        type: "audio",
        kapso: {
          transcript: { text: "Hoy tuve una jornada normal." },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioPayload,
        firma: firmar(audioPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    const pregunta = eventoTexto("¿Cómo atiendo a una persona sin cita? Su cédula es 1020304050.", {
      phone_number: TELEFONO,
    });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: pregunta,
        firma: firmar(pregunta),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toStrictEqual([
      "¿Cómo atiendo a una persona sin cita? Su cédula es 1020304050.",
    ]);
    expect(almacenCatarsis.todos()[0]?.estadoConsentimiento).toBe("pendiente");

    const interacciones = almacenCatarsis.interacciones();
    const consultaTexto = interacciones.find((item) => item.canal === "texto");
    expect(consultaTexto?.tipoInteraccion).toBe("consulta");
    expect(consultaTexto?.mensajeSeguro).toContain("[documento]");
    expect(consultaTexto?.mensajeSeguro).not.toContain("1020304050");
    expect(consultaTexto?.respuestaAsistente).toContain("Respuesta IA para:");
  });

  it("remembers user consent and auto-analyzes subsequent catharsis audios without re-asking", async () => {
    const primerAudio = JSON.stringify({
      message: {
        id: "wamid.audio.mem.1",
        type: "audio",
        kapso: {
          transcript: { text: "Hoy estuve muy agotado y frustrado en la ventanilla." },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: primerAudio,
        firma: firmar(primerAudio),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );
    expect(envios).toHaveLength(1);
    expect(envios[0]?.texto).toContain("¿Podemos usar esta información");

    const siPayload = eventoTexto("sí", { phone_number: TELEFONO });
    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: siPayload,
        firma: firmar(siPayload),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );
    expect(envios).toHaveLength(2);
    expect(envios[1]?.texto).toContain("Gracias por autorizarlo");

    // Second catharsis audio from the same user must skip the consent prompt completely
    const segundoAudio = JSON.stringify({
      message: {
        id: "wamid.audio.mem.2",
        type: "audio",
        kapso: {
          transcript: { text: "Hoy me sentí tranquilo y satisfecho ayudando a las familias." },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: segundoAudio,
        firma: firmar(segundoAudio),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios).toHaveLength(3);
    expect(envios[2]?.texto).not.toContain("¿Podemos usar esta información");
    expect(envios[2]?.texto).not.toContain("Gracias por autorizarlo");
    expect(envios[2]?.texto).toContain("Recibí tu nota de voz");

    const guardadas = almacenCatarsis.todos();
    expect(guardadas).toHaveLength(2);
    expect(guardadas[1]?.estadoConsentimiento).toBe("autorizado");
    expect(guardadas[1]?.analisis?.sentimiento).toBe("positivo");
  });

  it("routes normal operational audio questions to Asistente and persists the redacted transcript", async () => {
    const audioConsulta = JSON.stringify({
      message: {
        id: "wamid.audio.consulta.1",
        type: "audio",
        kapso: {
          transcript: {
            text: "Si la persona con cédula 1020304050 no tiene documento de identidad físico y tampoco se acuerda del número de la cédula, ¿cómo le hago? ¿Qué hago?",
          },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: audioConsulta,
        firma: firmar(audioConsulta),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(preguntas).toHaveLength(1);
    expect(preguntas[0]).toContain("[documento]");
    expect(preguntas[0]).not.toContain("1020304050");
    expect(almacenCatarsis.todos()).toHaveLength(0);
    expect(envios).toHaveLength(1);
    expect(envios[0]?.texto).toContain("Respuesta IA para:");

    const interacciones = almacenCatarsis.interacciones();
    expect(interacciones).toHaveLength(1);
    expect(interacciones[0]?.canal).toBe("audio");
    expect(interacciones[0]?.tipoInteraccion).toBe("consulta");
    expect(interacciones[0]?.mensajeSeguro).not.toContain("1020304050");
    expect(interacciones[0]?.respuestaAsistente).toContain("Respuesta IA para:");
  });

  it("records consent and confirms cleanly when tapping an old catarsis_si button with no pending audio", async () => {
    const botonViejo = JSON.stringify({
      message: {
        id: "wamid.btn.stale",
        type: "interactive",
        interactive: {
          type: "button_reply",
          button_reply: { id: BOTON_CATARSIS_SI, title: "Sí, autorizo" },
        },
      },
      conversation: {
        phone_number: TELEFONO,
        phone_number_id: PHONE_NUMBER_ID,
      },
    });

    await Effect.runPromise(
      procesarWebhookKapso({
        cuerpo: botonViejo,
        firma: firmar(botonViejo),
        evento: "whatsapp.message.received",
      }).pipe(Effect.provide(deps)),
    );

    expect(envios).toHaveLength(1);
    expect(envios[0]?.texto).toContain("autorización");
    expect(
      await Effect.runPromise(almacenCatarsis.tieneConsentimientoAutorizado(TELEFONO, TELEFONO)),
    ).toBe(true);
  });
});
