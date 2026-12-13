import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import {
  AvisoPractica,
  CambioPreferencia,
  EstadoAviso,
  EventoMensajeRecibido,
  PreferenciaAvisos,
  SolicitudAviso,
} from "./avisos.ts";

describe("AvisoPractica", () => {
  it("drops results and conversation details when decoding", () => {
    const aviso = Schema.decodeUnknownSync(AvisoPractica)({
      tipo: "recordatorio_practica",
      enlace: "https://entrenador.example/practica",
      puntaje: 42,
      feedback: "No dijiste qué sigue",
    });

    expect(Object.keys(aviso).toSorted()).toStrictEqual(["enlace", "tipo"]);
  });

  it("rejects any other kind of message", () => {
    expect(() =>
      Schema.decodeUnknownSync(AvisoPractica)({
        tipo: "resultado_practica",
        enlace: "https://entrenador.example/practica",
      }),
    ).toThrow();
  });
});

describe("PreferenciaAvisos", () => {
  it("requires an explicit yes or no", () => {
    expect(() =>
      Schema.decodeUnknownSync(PreferenciaAvisos)({ actualizado: "2026-12-12T00:00:00.000Z" }),
    ).toThrow();
  });
});

describe("telefono", () => {
  it("accepts E.164 and rejects a number without the country code", () => {
    expect(
      Schema.decodeUnknownSync(CambioPreferencia)({
        telefono: "+573001234567",
        acepta: true,
      }).telefono,
    ).toBe("+573001234567");

    expect(() =>
      Schema.decodeUnknownSync(CambioPreferencia)({ telefono: "3001234567", acepta: true }),
    ).toThrow();
  });

  it("keeps the number in the state and the send request", () => {
    expect(
      Schema.decodeUnknownSync(EstadoAviso)({
        telefono: "+573001234567",
        acepta: false,
        actualizado: "2026-12-12T00:00:00.000Z",
      }).acepta,
    ).toBe(false);

    expect(
      Schema.decodeUnknownSync(SolicitudAviso)({
        telefono: "+573001234567",
        enlace: "https://entrenador.example/practica",
      }).enlace,
    ).toBe("https://entrenador.example/practica");
  });
});

describe("EventoMensajeRecibido", () => {
  it("decodes a Kapso v2 inbound text message and drops unknown fields", () => {
    const evento = Schema.decodeUnknownSync(EventoMensajeRecibido)({
      message: {
        id: "wamid.123",
        timestamp: "1730092800",
        type: "text",
        text: { body: "¿Qué hago si alguien llega sin cita?" },
        kapso: { direction: "inbound" },
      },
      conversation: {
        id: "conv_123",
        phone_number: "+573001234567",
        phone_number_id: "1447526541786355",
      },
      is_new_conversation: false,
      phone_number_id: "1447526541786355",
    });

    expect(evento.message.text?.body).toBe("¿Qué hago si alguien llega sin cita?");
    expect(evento.conversation.phone_number).toBe("+573001234567");
    expect(Object.keys(evento).toSorted()).toStrictEqual(["conversation", "message"]);
  });

  it("decodes a BSUID sender whose phone number arrives as null", () => {
    const evento = Schema.decodeUnknownSync(EventoMensajeRecibido)({
      message: {
        id: "wamid.123",
        type: "text",
        text: { body: "Hola" },
        kapso: { direction: "inbound" },
      },
      conversation: {
        id: "conv_123",
        phone_number: null,
        phone_number_id: "1447526541786355",
        business_scoped_user_id: "CO.1743254147594953",
        username: "diego_aguirre_tenjo",
      },
      is_new_conversation: false,
      phone_number_id: "1447526541786355",
    });

    expect(evento.conversation.phone_number).toBeNull();
    expect(evento.conversation.business_scoped_user_id).toBe("CO.1743254147594953");
    expect(evento.message.text?.body).toBe("Hola");
  });

  it("keeps the raw sender so the handler can normalize it", () => {
    const evento = Schema.decodeUnknownSync(EventoMensajeRecibido)({
      message: { id: "wamid.123", type: "text", text: { body: "Hola" } },
      conversation: { phone_number: "573001234567", phone_number_id: "1447526541786355" },
    });

    expect(evento.conversation.phone_number).toBe("573001234567");
  });
});
