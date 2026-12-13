import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import {
  construirMensajeAudioChunk,
  decodificarMensajeVoz,
  remuestrearA16k,
} from "./voz-cliente.ts";

describe("voz-cliente (protocolo ElevenLabs scribe_v2_realtime)", () => {
  it("builds input_audio_chunk using message_type instead of type", () => {
    const mensaje = construirMensajeAudioChunk("AAAA", false);

    expect(mensaje).toEqual({
      message_type: "input_audio_chunk",
      audio_base_64: "AAAA",
      commit: false,
      sample_rate: 16000,
    });
  });

  it("decodes partial, committed and error messages by message_type and ignores session_started", () => {
    const parcial = decodificarMensajeVoz(
      JSON.stringify({ message_type: "partial_transcript", text: "Buenos días" }),
    );
    const final = decodificarMensajeVoz(
      JSON.stringify({ message_type: "committed_transcript", text: "Buenos días, señora." }),
    );
    const error = decodificarMensajeVoz(
      JSON.stringify({ message_type: "auth_error", error: "token expired" }),
    );
    const control = decodificarMensajeVoz(
      JSON.stringify({ message_type: "session_started", session_id: "abc" }),
    );

    expect(Option.getOrNull(parcial)).toEqual({
      message_type: "partial_transcript",
      text: "Buenos días",
    });
    expect(Option.getOrNull(final)).toEqual({
      message_type: "committed_transcript",
      text: "Buenos días, señora.",
    });
    expect(Option.getOrNull(error)).toEqual({ message_type: "auth_error" });
    expect(Option.isNone(control)).toBe(true);
  });

  it("downsamples 48 kHz microphone buffers cleanly to 16 kHz", () => {
    const origen = new Float32Array(480);
    for (let i = 0; i < origen.length; i += 1) {
      origen[i] = i / 480;
    }

    const salida = remuestrearA16k(origen, 48000);
    expect(salida.length).toBe(160);
    expect(salida[0]).toBeCloseTo(0, 4);
    expect(salida[80]).toBeCloseTo(0.5, 2);

    const sinCambios = remuestrearA16k(origen, 16000);
    expect(sinCambios).toBe(origen);
  });
});
