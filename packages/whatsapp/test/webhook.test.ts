import { Asistente } from "@govtech/asistente";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  WhatsApp,
  WhatsAppConfig,
  leerConfiguracionWhatsApp,
  procesarWebhookKapso,
} from "../src/index.ts";

const SECRETO = "secreto-de-prueba";
const TELEFONO = "+573001234567";
const PHONE_NUMBER_ID = "1447526541786355";

const envios: Array<{ readonly destinatario: string; readonly texto: string }> = [];
const preguntas: Array<string> = [];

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

const deps = Layer.mergeAll(
  Layer.succeed(
    WhatsAppConfig,
    leerConfiguracionWhatsApp({
      KAPSO_API_KEY: "llave",
      KAPSO_PHONE_NUMBER_ID: PHONE_NUMBER_ID,
      KAPSO_WEBHOOK_SECRET: SECRETO,
    }),
  ),
  Layer.succeed(WhatsApp, {
    enviarRecordatorio: () => Effect.succeed("wamid.recordatorio"),
    enviarTexto: (destinatario, cuerpo) =>
      Effect.sync(() => {
        envios.push({
          destinatario: destinatario.bsuid ?? destinatario.telefono ?? "",
          texto: cuerpo,
        });
        return "wamid.texto";
      }),
  }),
  Layer.succeed(Asistente, {
    responder: (mensaje) =>
      Effect.sync(() => {
        preguntas.push(mensaje);
        return `Respuesta IA para: ${mensaje}`;
      }),
  }),
);

beforeEach(() => {
  envios.length = 0;
  preguntas.length = 0;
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
});
