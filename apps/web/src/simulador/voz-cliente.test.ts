import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";

import { MENSAJE_DE_LA_VOZ, trozoDeAudio } from "./voz-cliente";

const leer = Schema.decodeUnknownOption(Schema.fromJsonString(MENSAJE_DE_LA_VOZ));

describe("voz-cliente: protocolo de ElevenLabs", () => {
  it("envía el audio con message_type, que es lo que ElevenLabs acepta", () => {
    expect(JSON.parse(trozoDeAudio("AAAA", false))).toEqual({
      message_type: "input_audio_chunk",
      audio_base_64: "AAAA",
      commit: false,
      sample_rate: 16000,
    });
  });

  it("lee transcripciones parciales y confirmadas con message_type", () => {
    const parcial = leer(
      JSON.stringify({ message_type: "partial_transcript", text: "Buenos días" }),
    );
    const final = leer(
      JSON.stringify({ message_type: "committed_transcript", text: "Buenos días, doña Esther." }),
    );
    expect(Option.isSome(parcial)).toBe(true);
    expect(Option.isSome(final)).toBe(true);
  });

  it("ignora otros mensajes del servicio, como session_started o input_error", () => {
    expect(
      Option.isNone(leer(JSON.stringify({ message_type: "session_started", session_id: "x" }))),
    ).toBe(true);
    expect(Option.isNone(leer(JSON.stringify({ message_type: "input_error", error: "x" })))).toBe(
      true,
    );
    expect(Option.isNone(leer(JSON.stringify({ type: "partial_transcript", text: "viejo" })))).toBe(
      true,
    );
  });
});
