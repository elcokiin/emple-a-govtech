import type { SesionVoz, VozMotivo } from "@govtech/domain/simulador";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

/**
 * Browser side of the voice practice. Two modes:
 * - `simulada`: no microphone and no provider. The script walks through short, realistic lines of a
 *   public servant so the demo works offline, without keys.
 * - real: microphone → 16 kHz PCM → ElevenLabs realtime. The audio is streamed and discarded; it is
 *   never stored, here or in the provider (business rule 2).
 *
 * Nothing here touches React: the practice machine owns the lifecycle.
 */

/** What the screen needs to hear back from a voice session. */
export interface EntradaEscucha {
  readonly sesion: SesionVoz;
  /** Lines the simulated mode reads, in order. The first one is used for this turn. */
  readonly guionRespaldo: ReadonlyArray<string>;
  readonly onParcial: (texto: string) => void;
  readonly onNivel: (nivel: number) => void;
  readonly onFinal: (texto: string) => void;
  readonly onFallo: (motivo: VozMotivo) => void;
}

export interface ControlEscucha {
  /** Stops capturing and keeps what was said, without sending it. */
  readonly detener: () => void;
  /** Stops capturing, closes the turn and delivers the transcript. */
  readonly terminar: () => void;
  /** Tears everything down; nothing is delivered. */
  readonly cancelar: () => void;
}

/** Lines of the offline demo: a public servant who acknowledges, explains and closes. */
export const GUION_DEMO: ReadonlyArray<string> = [
  "Buenos días, entiendo su molestia. Cuénteme con calma qué le dijeron.",
  "Le explico en dos pasos: primero revisamos su cita y después le confirmo el recibo.",
  "Sí, entiendo. Lo que necesito es el número de radicado para buscar su trámite.",
  "Le voy a resumir lo que hicimos y qué sigue para que quedemos tranquilos.",
  "Muchas gracias por su paciencia. Le dejo el siguiente paso por escrito.",
];

/** ElevenLabs realtime speech-to-text tags every message with `message_type` (not `type`). */
export const MENSAJE_DE_LA_VOZ = Schema.Union([
  Schema.Struct({ message_type: Schema.Literal("partial_transcript"), text: Schema.String }),
  Schema.Struct({ message_type: Schema.Literal("committed_transcript"), text: Schema.String }),
]);

/** The audio chunk ElevenLabs accepts; any other shape is answered with `input_error`. */
export const trozoDeAudio = (audioBase64: string, cerrarTurno: boolean): string =>
  JSON.stringify({
    message_type: "input_audio_chunk",
    audio_base_64: audioBase64,
    commit: cerrarTurno,
    sample_rate: 16000,
  });

const TROZO_DE_ESPERA = 260;
const TROZO_POR_PALABRA = 320;
const ESPERA_DEL_CIERRE = 3000;

const sinEscucha: ControlEscucha = {
  detener: () => undefined,
  terminar: () => undefined,
  cancelar: () => undefined,
};

const unir = (previo: string, nuevo: string): string =>
  `${previo} ${nuevo}`.replace(/\s+/gu, " ").trim();

/** Simulated voice: the script speaks word by word, so the transcript moves on screen. */
const escuchaSimulada = (entrada: EntradaEscucha): ControlEscucha => {
  const frase = entrada.guionRespaldo[0] ?? GUION_DEMO[0] ?? "";
  const palabras = frase.split(/\s+/u).filter((palabra) => palabra.length > 0);
  let dicho = "";
  let posicion = 0;
  let reloj: number | undefined;
  let vivo = true;

  const limpiar = () => {
    if (reloj !== undefined) {
      window.clearTimeout(reloj);
      reloj = undefined;
    }
  };

  const avanzar = () => {
    if (!vivo) {
      return;
    }
    const palabra = palabras[posicion];
    if (palabra === undefined) {
      entrada.onNivel(0);
      return;
    }
    dicho = unir(dicho, palabra);
    posicion += 1;
    entrada.onParcial(dicho);
    entrada.onNivel(0.35 + (posicion % 4) * 0.15);
    reloj = window.setTimeout(avanzar, TROZO_POR_PALABRA);
  };

  reloj = window.setTimeout(avanzar, TROZO_DE_ESPERA);

  return {
    detener: () => {
      limpiar();
      entrada.onNivel(0);
    },
    terminar: () => {
      limpiar();
      if (!vivo) {
        return;
      }
      vivo = false;
      entrada.onNivel(0);
      const dichoFinal = dicho.trim();
      if (dichoFinal.length === 0) {
        entrada.onFallo("sin_transcripcion");
        return;
      }
      entrada.onFinal(dichoFinal);
    },
    cancelar: () => {
      limpiar();
      vivo = false;
      entrada.onNivel(0);
    },
  };
};

const aInt16 = (muestras: Float32Array): Int16Array => {
  const salida = new Int16Array(muestras.length);
  for (let indice = 0; indice < muestras.length; indice += 1) {
    const muestra = Math.max(-1, Math.min(1, muestras[indice] ?? 0));
    salida[indice] = muestra < 0 ? muestra * 0x8000 : muestra * 0x7fff;
  }
  return salida;
};

const aBase64 = (muestras: Int16Array): string => {
  const bytes = new Uint8Array(muestras.buffer, muestras.byteOffset, muestras.byteLength);
  let texto = "";
  for (let inicio = 0; inicio < bytes.length; inicio += 0x8000) {
    texto += String.fromCharCode(...bytes.subarray(inicio, inicio + 0x8000));
  }
  return btoa(texto);
};

const urlDelSocket = (sesion: SesionVoz): string => {
  const parametros = new URLSearchParams({
    token: sesion.token,
    model_id: "scribe_v2_realtime",
    audio_format: "pcm_16000",
    language_code: "es",
    commit_strategy: "manual",
  });
  return `wss://api.elevenlabs.io/v1/speech-to-text/realtime?${parametros.toString()}`;
};

/** Real voice: microphone to the realtime provider. Every failure has the chat alternative. */
const escuchaReal = (entrada: EntradaEscucha): ControlEscucha => {
  if (!("mediaDevices" in navigator) || !("WebSocket" in window)) {
    entrada.onFallo("sin_soporte");
    return sinEscucha;
  }

  let vivo = true;
  let texto = "";
  let pendienteDeCierre = false;
  let relojDeCierre: number | undefined;
  let contexto: AudioContext | undefined;
  let fuente: MediaStreamAudioSourceNode | undefined;
  let procesador: ScriptProcessorNode | undefined;
  let flujo: MediaStream | undefined;
  let socket: WebSocket | undefined;

  const limpiarAudio = () => {
    if (procesador !== undefined) {
      procesador.onaudioprocess = null;
      procesador.disconnect();
      procesador = undefined;
    }
    if (fuente !== undefined) {
      fuente.disconnect();
      fuente = undefined;
    }
    if (flujo !== undefined) {
      for (const pista of flujo.getTracks()) {
        pista.stop();
      }
      flujo = undefined;
    }
    if (contexto !== undefined) {
      void contexto.close();
      contexto = undefined;
    }
  };

  const cerrar = () => {
    vivo = false;
    if (relojDeCierre !== undefined) {
      window.clearTimeout(relojDeCierre);
      relojDeCierre = undefined;
    }
    limpiarAudio();
    if (socket !== undefined) {
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.close();
      socket = undefined;
    }
  };

  const entregar = () => {
    if (!vivo) {
      return;
    }
    const dicho = texto.trim();
    cerrar();
    if (dicho.length === 0) {
      entrada.onFallo("sin_transcripcion");
      return;
    }
    entrada.onFinal(dicho);
  };

  const enviarTrozo = (trozo: string, cerrarTurno: boolean) => {
    if (socket === undefined || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    socket.send(trozoDeAudio(trozo, cerrarTurno));
  };

  const escucharMensajes = (evento: MessageEvent) => {
    const crudo: unknown = evento.data;
    const mensaje = Schema.decodeUnknownOption(Schema.fromJsonString(MENSAJE_DE_LA_VOZ))(crudo);
    if (Option.isNone(mensaje)) {
      return;
    }
    switch (mensaje.value.message_type) {
      case "partial_transcript": {
        // A partial carries the whole uncommitted turn so far, not a delta.
        texto = unir("", mensaje.value.text);
        entrada.onParcial(texto);
        return;
      }
      case "committed_transcript": {
        const cerrado = mensaje.value.text.trim();
        if (cerrado.length > 0) {
          texto = cerrado;
        }
        entregar();
        return;
      }
      default:
        return;
    }
  };

  const abrirSocket = (sesion: SesionVoz) => {
    const nuevo = new WebSocket(urlDelSocket(sesion));
    socket = nuevo;
    nuevo.onmessage = (evento: MessageEvent) => {
      escucharMensajes(evento);
    };
    nuevo.onerror = () => {
      if (pendienteDeCierre) {
        return;
      }
      cerrar();
      entrada.onFallo("error");
    };
    nuevo.onopen = () => {
      if (!vivo) {
        return;
      }
      contexto = new AudioContext({ sampleRate: 16000 });
      const origen = contexto.createMediaStreamSource(flujo ?? new MediaStream());
      fuente = origen;
      const nodo = contexto.createScriptProcessor(4096, 1, 1);
      procesador = nodo;
      nodo.onaudioprocess = (evento: AudioProcessingEvent) => {
        if (!vivo || pendienteDeCierre) {
          return;
        }
        const canal = evento.inputBuffer.getChannelData(0);
        const pcm = aInt16(canal);
        const suma = canal.reduce((total, muestra) => total + muestra * muestra, 0);
        const rms = Math.sqrt(suma / Math.max(1, canal.length));
        entrada.onNivel(Math.min(1, rms * 6));
        enviarTrozo(aBase64(pcm), false);
      };
      origen.connect(nodo);
      nodo.connect(contexto.destination);
    };
  };

  navigator.mediaDevices.getUserMedia({ audio: true }).then(
    (resultado) => {
      if (!vivo) {
        for (const pista of resultado.getTracks()) {
          pista.stop();
        }
        return;
      }
      flujo = resultado;
      abrirSocket(entrada.sesion);
    },
    () => {
      if (!vivo) {
        return;
      }
      cerrar();
      entrada.onFallo("permiso_negado");
    },
  );

  return {
    detener: () => {
      pendienteDeCierre = true;
      limpiarAudio();
      entrada.onNivel(0);
    },
    terminar: () => {
      if (!vivo || pendienteDeCierre) {
        return;
      }
      pendienteDeCierre = true;
      limpiarAudio();
      entrada.onNivel(0);
      enviarTrozo("", true);
      relojDeCierre = window.setTimeout(entregar, ESPERA_DEL_CIERRE);
    },
    cancelar: () => {
      cerrar();
      entrada.onNivel(0);
    },
  };
};

/** Opens a voice session: simulated lines when there is no provider, the microphone otherwise. */
export const crearSesionEscucha = (entrada: EntradaEscucha): ControlEscucha =>
  entrada.sesion.simulada ? escuchaSimulada(entrada) : escuchaReal(entrada);

export interface EntradaReproductor {
  /** Told when the citizen starts and stops speaking, so the face can move. */
  readonly onHablando: (hablando: boolean) => void;
}

export interface Reproductor {
  /** Plays one citizen turn after another; a broken audio never hides the subtitles. */
  readonly reproducir: (urls: ReadonlyArray<string>) => void;
  readonly detener: () => void;
}

/** Sequential playback of the citizen's turns. Silence on failure, never an exception. */
export const crearReproductorAudio = (entrada: EntradaReproductor): Reproductor => {
  let pendientes: ReadonlyArray<string> = [];
  let actual: HTMLAudioElement | undefined;

  const soltar = () => {
    if (actual !== undefined) {
      actual.onended = null;
      actual.onerror = null;
      actual.pause();
      actual = undefined;
    }
  };

  const terminar = () => {
    soltar();
    entrada.onHablando(false);
  };

  const siguiente = () => {
    soltar();
    const [url, ...resto] = pendientes;
    pendientes = resto;
    if (url === undefined) {
      terminar();
      return;
    }
    const audio = new Audio(url);
    actual = audio;
    entrada.onHablando(true);
    audio.onended = () => siguiente();
    audio.onerror = () => siguiente();
    void audio.play().catch(() => siguiente());
  };

  return {
    reproducir: (urls) => {
      const sonoras = urls.filter((url) => url !== "");
      if (sonoras.length === 0) {
        return;
      }
      pendientes = [...pendientes, ...sonoras];
      if (actual === undefined) {
        siguiente();
      }
    },
    /** Silencing the speaker empties the queue; the next turn sounds again when turned back on. */
    detener: () => {
      pendientes = [];
      terminar();
    },
  };
};
