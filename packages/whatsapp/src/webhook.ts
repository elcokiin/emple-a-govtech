import {
  AnalizadorSentimiento,
  Asistente,
  TARJETA_AYUDA_URGENTE_WHATSAPP,
  construirRespuestaPersonalizadaCatarsis,
  detectarSenalUrgente,
} from "@govtech/asistente";
import type { AsistenteNoConfigurado, AsistenteNoRespondio } from "@govtech/domain/asistente";
import {
  AvisoNoConfigurado,
  type AvisoNoEnviado,
  EventoMensajeRecibido,
  FirmaInvalida,
} from "@govtech/domain/avisos";
import { esTelefonoValido, normalizarTelefono, ocultarDatosPersonales } from "@govtech/utils";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { CatarsisStore } from "./catarsis-store.ts";
import { type BotonWhatsApp, type DestinatarioWhatsApp, WhatsApp } from "./cliente.ts";
import { WhatsAppConfig } from "./config.ts";
import { verificarFirma } from "./firma.ts";

export interface EntradaWebhookKapso {
  readonly cuerpo: string;
  readonly firma: string | undefined;
  readonly evento: string | undefined;
}

export type ErrorWebhookKapso =
  | FirmaInvalida
  | AvisoNoConfigurado
  | AvisoNoEnviado
  | AsistenteNoConfigurado
  | AsistenteNoRespondio;

export const BOTON_CATARSIS_SI = "catarsis_si";
export const BOTON_CATARSIS_NO = "catarsis_no";

const BOTONES_CONSENTIMIENTO_CATARSIS: ReadonlyArray<BotonWhatsApp> = [
  { id: BOTON_CATARSIS_SI, titulo: "Sí, autorizo" },
  { id: BOTON_CATARSIS_NO, titulo: "No, solo privada" },
];

const PREGUNTA_CONSENTIMIENTO_CATARSIS = [
  "Recibí tu nota de voz y guardé la transcripción en tu espacio privado de catarsis (el audio no se guarda).",
  "",
  "¿Podemos usar esta información de tu catarsis para medir tus niveles de satisfacción y bienestar y ayudarte de una manera más individualizada?",
  "Administradores y entrenadores solo verán cifras agregadas, nunca tu texto ni tu nombre. Si autorizas, recordaremos tu permiso para no volvértelo a preguntar.",
  "",
  "Responde *Sí* para autorizar o *No* para dejarla solo para ti.",
].join("\n");

const RESPUESTA_AUDIO_SIN_TRANSCRIPCION =
  "Recibí tu nota de voz, pero todavía no llegó la transcripción. Intenta enviarla de nuevo en unos segundos o escríbenos brevemente cómo te sientes.";

const RESPUESTA_CATARSIS_PRIVADA =
  "Entendido. Tu catarsis quedó guardada solo para ti y no se usará para medir satisfacción ni análisis. Puedes releerla o borrarla cuando quieras en Catarsis.";

const RESPUESTA_AUTORIZACION_RECORDADA =
  "Tu autorización ya quedó registrada. En tus próximas notas de voz de catarsis no volveremos a preguntarte.";

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const AFIRMATIVOS: ReadonlyArray<RegExp> = [
  /^(si+|sip+|sipo+|claro|dale|ok|okay|vale|bueno|listo|obvio|de una|por supuesto|autorizo|acepto|de acuerdo|confirm[oa])(\s+(por favor|claro|autorizo|acepto|dale|gracias|uso|usenla|pueden))?[!.,\s]*$/u,
  /^si,?\s+autorizo[!.,\s]*$/u,
];

const NEGATIVOS: ReadonlyArray<RegExp> = [
  /^(no+|nop+|nope|nel|mejor no|no gracias|no autorizo|no acepto|no quiero|privad[oa]|solo privad[oa]|solo para mi|no,?\s+solo privad[oa])[!.,\s]*$/u,
];

/** Classifies a quick-reply button or free-text reply to the catharsis consent question. */
export function clasificarRespuestaConsentimiento(
  texto: string | undefined,
  buttonId: string | undefined,
): "si" | "no" | "otra" {
  if (buttonId === BOTON_CATARSIS_SI) {
    return "si";
  }
  if (buttonId === BOTON_CATARSIS_NO) {
    return "no";
  }
  if (texto === undefined || texto.trim() === "") {
    return "otra";
  }
  const limpio = normalizar(texto);
  if (AFIRMATIVOS.some((patron) => patron.test(limpio))) {
    return "si";
  }
  if (NEGATIVOS.some((patron) => patron.test(limpio))) {
    return "no";
  }
  return "otra";
}

/** Extracts Kapso's audio transcript text from `message.kapso.transcript.text` or `content`. */
export function extraerTranscripcionAudio(
  message: EventoMensajeRecibido["message"],
): string | undefined {
  const directo = message.kapso?.transcript?.text?.trim();
  if (directo !== undefined && directo !== "") {
    return directo;
  }
  const contenido = message.kapso?.content;
  if (contenido === undefined || contenido === null) {
    return undefined;
  }
  const coincidencia = /Transcript:\s*([\s\S]+)$/iu.exec(contenido);
  const extraido = coincidencia?.[1]?.trim();
  return extraido === undefined || extraido === "" ? undefined : extraido;
}

function contarCambiosRedaccion(original: string, limpio: string): number {
  const marcadores = limpio.match(/\[(correo|dirección|teléfono|documento)\]/gu);
  if (marcadores !== null) {
    return marcadores.length;
  }
  return original === limpio ? 0 : 1;
}

function enviarPreguntaConsentimiento(
  whatsapp: WhatsApp["Service"],
  destinatario: DestinatarioWhatsApp,
  cuerpo: string,
): Effect.Effect<string, AvisoNoConfigurado | AvisoNoEnviado> {
  if (whatsapp.enviarBotones === undefined) {
    return whatsapp.enviarTexto(destinatario, cuerpo);
  }
  return whatsapp
    .enviarBotones(destinatario, cuerpo, BOTONES_CONSENTIMIENTO_CATARSIS)
    .pipe(Effect.catch(() => whatsapp.enviarTexto(destinatario, cuerpo)));
}

function enviarRespuestaAsistente(
  whatsapp: WhatsApp["Service"],
  destinatario: DestinatarioWhatsApp,
  respuesta: string,
  mensajeSeguimiento: string | undefined,
): Effect.Effect<void, AvisoNoConfigurado | AvisoNoEnviado> {
  return Effect.gen(function* () {
    yield* whatsapp.enviarTexto(destinatario, respuesta);
    if (mensajeSeguimiento !== undefined) {
      yield* whatsapp
        .enviarTexto(destinatario, mensajeSeguimiento)
        .pipe(
          Effect.catch((error) =>
            Effect.logWarning(
              `La respuesta principal se envió, pero el mensaje de seguimiento falló: ${String(error)}`,
            ),
          ),
        );
    }
  });
}

/**
 * Verifies a signed Kapso v2 webhook event:
 * 1. Audio messages (`type: "audio"`): extracts Kapso's transcript (never downloading or storing
 *    the audio), redacts PII, and asks TypeSafe Jev whether the transcript is emotional `catarsis`
 *    or a normal operational `consulta`:
 *    - `consulta`: answers directly with the AI `Asistente` (Manual V3 / Croma / route links) and
 *      saves the PII-redacted transcript + reply for future aggregated indicators.
 *    - `catarsis`: saves to `catarsis` + interaction log; if the user already granted consent
 *      previously, analyzes immediately with Jev without re-prompting; otherwise shows the urgent
 *      card if needed and asks explicit consent once.
 * 2. Consent replies (interactive button reply or text "sí"/"sip"/"no") when a pending catharsis
 *    exists: authorizes + remembers consent for this identity + analyzes with TypeSafe Jev (or
 *    marks private on "no"), and sends an individualized reply.
 * 3. All other text messages: routes to the channel-agnostic `Asistente`, records the PII-redacted
 *    interaction for indicators, and sends the reply plus optional follow-up link.
 */
export function procesarWebhookKapso(
  entrada: EntradaWebhookKapso,
): Effect.Effect<
  { readonly ok: boolean },
  ErrorWebhookKapso,
  WhatsAppConfig | WhatsApp | Asistente | CatarsisStore | AnalizadorSentimiento
> {
  return Effect.gen(function* () {
    const config = yield* WhatsAppConfig;
    const secreto = config.kapsoWebhookSecret;

    if (secreto === undefined) {
      return yield* Effect.fail(
        new AvisoNoConfigurado({ motivo: "Falta configurar KAPSO_WEBHOOK_SECRET." }),
      );
    }

    const firmaValida =
      entrada.firma === undefined
        ? false
        : yield* verificarFirma(secreto, entrada.cuerpo, entrada.firma);

    if (!firmaValida) {
      return yield* Effect.fail(new FirmaInvalida({ motivo: "Firma del webhook inválida." }));
    }

    if (entrada.evento !== "whatsapp.message.received") {
      yield* Effect.logDebug(`Webhook ignorado: evento '${entrada.evento ?? "sin header"}'.`);
      return { ok: true };
    }

    const decodificado = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(EventoMensajeRecibido),
    )(entrada.cuerpo).pipe(Effect.option);

    if (Option.isNone(decodificado)) {
      yield* Effect.logWarning("Webhook con cuerpo inesperado; se ignora.");
      return { ok: true };
    }

    const evento = decodificado.value;
    if (
      config.kapsoPhoneNumberId !== undefined &&
      evento.conversation.phone_number_id !== config.kapsoPhoneNumberId
    ) {
      yield* Effect.logDebug(`Webhook de otro número: '${evento.conversation.phone_number_id}'.`);
      return { ok: true };
    }

    const bsuid = evento.conversation.business_scoped_user_id ?? undefined;
    const crudo = evento.conversation.phone_number?.trim();
    const telefono =
      crudo === undefined || crudo === ""
        ? undefined
        : normalizarTelefono(crudo.startsWith("+") ? crudo : `+${crudo}`);
    const telefonoValido = telefono !== undefined && esTelefonoValido(telefono);

    if (bsuid === undefined && !telefonoValido) {
      yield* Effect.logWarning("Mensaje sin teléfono ni BSUID: no se puede responder.");
      return { ok: true };
    }

    const telefonoSeguro = telefonoValido ? telefono : undefined;
    const identidadWhatsapp = telefonoSeguro ?? bsuid ?? "";
    const destinatario: DestinatarioWhatsApp = {
      telefono: telefonoSeguro,
      bsuid,
    };

    const whatsapp = yield* WhatsApp;
    const catarsisStore = yield* CatarsisStore;
    const analizador = yield* AnalizadorSentimiento;

    // 1. Voice note -> extract Kapso transcript, redact PII, and let Jev classify catarsis vs consulta.
    if (evento.message.type === "audio") {
      const transcripcionCruda = extraerTranscripcionAudio(evento.message);
      if (transcripcionCruda === undefined) {
        yield* Effect.logInfo(
          `Audio '${evento.message.id}' llegó sin transcripción de Kapso; se avisa al servidor.`,
        );
        yield* whatsapp.enviarTexto(destinatario, RESPUESTA_AUDIO_SIN_TRANSCRIPCION);
        return { ok: true };
      }

      const transcripcionSegura = ocultarDatosPersonales(transcripcionCruda).trim();
      const datosOcultos = contarCambiosRedaccion(transcripcionCruda, transcripcionSegura);
      const clasificacion = yield* analizador.clasificarTipoAudio(transcripcionSegura);

      if (clasificacion.tipo === "consulta") {
        const asistente = yield* Asistente;
        const resultado = yield* asistente.responderConRuta(transcripcionSegura);
        const interaccion = yield* catarsisStore.registrarInteraccion({
          mensajeWhatsappId: evento.message.id,
          identidadWhatsapp,
          telefono: telefonoSeguro,
          canal: "audio",
          tipoInteraccion: "consulta",
          mensajeSeguro: transcripcionSegura,
          respuestaAsistente: resultado.respuesta,
          datosOcultos,
          rutaJev: resultado.enrutamiento.ruta,
          fuentesJev: resultado.enrutamiento.fuentesRequeridas,
          confianzaClasificacion: clasificacion.confianza,
          origenClasificacion: clasificacion.origen,
          modeloClasificacion: clasificacion.modelo,
        });

        if (!interaccion.creado) {
          yield* Effect.logDebug(
            `Audio de consulta '${evento.message.id}' ya procesado previamente; se omite reenvío.`,
          );
          return { ok: true };
        }

        yield* enviarRespuestaAsistente(
          whatsapp,
          destinatario,
          resultado.respuesta,
          resultado.mensajeSeguimiento,
        );
        return { ok: true };
      }

      const guardado = yield* catarsisStore.guardarPendiente({
        mensajeWhatsappId: evento.message.id,
        identidadWhatsapp,
        telefono: telefonoSeguro,
        transcripcion: transcripcionSegura,
        datosOcultos,
      });

      if (!guardado.creado) {
        yield* Effect.logDebug(
          `Audio '${evento.message.id}' ya procesado previamente; se omite reenvío de consentimiento.`,
        );
        return { ok: true };
      }

      yield* catarsisStore.registrarInteraccion({
        mensajeWhatsappId: evento.message.id,
        identidadWhatsapp,
        telefono: telefonoSeguro,
        canal: "audio",
        tipoInteraccion: "catarsis",
        mensajeSeguro: transcripcionSegura,
        datosOcultos,
        rutaJev: "catarsis",
        fuentesJev: [],
        confianzaClasificacion: clasificacion.confianza,
        origenClasificacion: clasificacion.origen,
        modeloClasificacion: clasificacion.modelo,
      });

      const yaAutorizo = yield* catarsisStore.tieneConsentimientoAutorizado(
        identidadWhatsapp,
        telefonoSeguro,
      );

      if (yaAutorizo) {
        const analisis = yield* analizador.analizar(transcripcionSegura);
        yield* catarsisStore.autorizar(guardado.registro.id, analisis);
        const respuesta = construirRespuestaPersonalizadaCatarsis(analisis, config.appWebUrl, {
          consentimientoPrevio: true,
        });
        yield* whatsapp.enviarTexto(destinatario, respuesta);
        return { ok: true };
      }

      const esUrgente = detectarSenalUrgente(transcripcionSegura);
      const mensajeConsentimiento = esUrgente
        ? `${TARJETA_AYUDA_URGENTE_WHATSAPP}\n\n${PREGUNTA_CONSENTIMIENTO_CATARSIS}`
        : PREGUNTA_CONSENTIMIENTO_CATARSIS;

      yield* enviarPreguntaConsentimiento(whatsapp, destinatario, mensajeConsentimiento);
      return { ok: true };
    }

    // 2. Interactive button reply or text reply while a pending catharsis awaits consent.
    const buttonId =
      evento.message.type === "interactive"
        ? evento.message.interactive?.button_reply?.id
        : undefined;
    const texto =
      evento.message.type === "text"
        ? evento.message.text?.body.trim()
        : evento.message.interactive?.button_reply?.title.trim();

    if (
      (evento.message.type !== "text" && evento.message.type !== "interactive") ||
      (buttonId === undefined && (texto === undefined || texto === ""))
    ) {
      yield* Effect.logDebug(`Mensaje sin texto ni audio (tipo '${evento.message.type}').`);
      return { ok: true };
    }

    const pendiente = yield* catarsisStore.obtenerPendiente(identidadWhatsapp);
    if (Option.isSome(pendiente)) {
      const decision = clasificarRespuestaConsentimiento(texto, buttonId);
      if (decision === "si") {
        const analisis = yield* analizador.analizar(pendiente.value.transcripcion);
        yield* catarsisStore.autorizar(pendiente.value.id, analisis);
        yield* catarsisStore.registrarConsentimiento(identidadWhatsapp, telefonoSeguro, true);
        const respuesta = construirRespuestaPersonalizadaCatarsis(analisis, config.appWebUrl);
        yield* whatsapp.enviarTexto(destinatario, respuesta);
        return { ok: true };
      }
      if (decision === "no") {
        yield* catarsisStore.rechazar(pendiente.value.id);
        yield* whatsapp.enviarTexto(destinatario, RESPUESTA_CATARSIS_PRIVADA);
        return { ok: true };
      }
    } else if (buttonId === BOTON_CATARSIS_SI) {
      yield* catarsisStore.registrarConsentimiento(identidadWhatsapp, telefonoSeguro, true);
      yield* whatsapp.enviarTexto(destinatario, RESPUESTA_AUTORIZACION_RECORDADA);
      return { ok: true };
    }

    if (evento.message.type !== "text" || texto === undefined || texto === "") {
      return { ok: true };
    }

    // 3. Regular text message -> channel-agnostic AI assistant with Jev routing + interaction log.
    const asistente = yield* Asistente;
    const resultado = yield* asistente.responderConRuta(texto);
    const textoSeguro = ocultarDatosPersonales(texto).trim();
    const datosOcultos = contarCambiosRedaccion(texto, textoSeguro);

    if (textoSeguro !== "") {
      yield* catarsisStore.registrarInteraccion({
        mensajeWhatsappId: evento.message.id,
        identidadWhatsapp,
        telefono: telefonoSeguro,
        canal: "texto",
        tipoInteraccion: resultado.enrutamiento.ruta === "catarsis" ? "catarsis" : "consulta",
        mensajeSeguro: textoSeguro,
        respuestaAsistente: resultado.respuesta,
        datosOcultos,
        rutaJev: resultado.enrutamiento.ruta,
        fuentesJev: resultado.enrutamiento.fuentesRequeridas,
        confianzaClasificacion: resultado.enrutamiento.confianzaRuta,
        origenClasificacion: resultado.enrutamiento.origen,
        modeloClasificacion: resultado.enrutamiento.modelo,
      });
    }

    yield* enviarRespuestaAsistente(
      whatsapp,
      destinatario,
      resultado.respuesta,
      resultado.mensajeSeguimiento,
    );

    return { ok: true };
  });
}
