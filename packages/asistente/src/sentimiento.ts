import * as TypeSafeClient from "@effect/ai-typesafe/TypeSafeClient";
import * as TypeSafeDecisionModel from "@effect/ai-typesafe/TypeSafeDecisionModel";
import type { Sensacion } from "@govtech/domain/catalogo";
import {
  AnalisisSentimientoCatarsis,
  ClasificacionAudioWhatsapp,
  type NivelSatisfaccionCatarsis,
  type SentimientoCatarsis,
  type TipoAudioWhatsapp,
} from "@govtech/domain/catarsis";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Decision from "effect/ai/Decision";
import * as DecisionModel from "effect/ai/DecisionModel";
import { AsistenteConfig, type ConfiguracionTypeSafe } from "./config.ts";

const UMBRAL_APOYO = 0.55;

/** Fixed urgent-help card text (business rule 6): always available even if AI is offline. */
export const TARJETA_AYUDA_URGENTE_WHATSAPP = [
  "No estás solo:",
  "1. Si hay peligro: aléjate, avisa a seguridad del punto y llama al 123.",
  "2. Respira: inhala 4 segundos, sostén 4, exhala 6. Repite tres veces.",
  "3. Pide un relevo corto a un compañero o a tu coordinador.",
  "4. Habla con bienestar de tu entidad o con tu ARL.",
].join("\n");

/** Input payload sent to TypeSafe Jev for sentiment analysis (always PII-redacted first). */
export const EntradaSentimiento = Schema.Struct({
  transcripcion: Schema.String,
});

/**
 * Single-pass TypeSafe Jev System One decision schema for consented voice catharsis:
 * classifies emotional polarity, Catarsis feeling bucket, satisfaction level, and urgent support need.
 */
export const SentimientoCatarsisPrompt = Decision.make({
  input: EntradaSentimiento,
  decisions: {
    sentimiento: Decision.classify({
      instructions:
        "Clasifica la polaridad emocional predominante en la transcripción de catarsis de un servidor público de Bogotá.",
      criteria: {
        positivo:
          "Expresa tranquilidad, gratitud, logro, orgullo por ayudar a la ciudadanía, motivación o satisfacción con su jornada.",
        neutro:
          "Describe su semana o una atención de forma equilibrada, informativa o con altibajos leves sin carga emocional intensa.",
        negativo:
          "Expresa frustración, agotamiento, tristeza, rabia, ansiedad, desbordamiento o malestar por situaciones vividas.",
      },
    }),
    sensacion: Decision.classify({
      instructions:
        "Clasifica cómo se siente el servidor público según las cuatro categorías de bienestar de Catarsis.",
      criteria: {
        bien: "Se siente bien, satisfecho, tranquilo, acompañado o con buena energía tras sus atenciones.",
        regular:
          "Se siente regular, algo cansado o con retos manejables, pero logra llevar la jornada.",
        cargado:
          "Se siente cargado, estresado, agotado, molesto o desgastado por atenciones difíciles o volumen de trabajo.",
        necesito_hablar:
          "Expresa desborde emocional fuerte, angustia profunda, sensación de no poder más, amenazas, violencia o necesidad de hablar con alguien.",
      },
    }),
    satisfaccion: Decision.classify({
      instructions:
        "Clasifica el nivel de satisfacción percibido por el servidor frente a su experiencia laboral y acompañamiento.",
      criteria: {
        alta: "Manifiesta alta satisfacción, sentirse apoyado, útil o con buenas herramientas para atender a la ciudadanía.",
        media:
          "Manifiesta satisfacción intermedia: valora aspectos de su trabajo pero señala dificultades o mejoras pendientes.",
        baja: "Manifiesta insatisfacción, desgaste fuerte, falta de apoyo o frustración sostenida en la atención.",
      },
    }),
    requiereApoyo: Decision.probability({
      instructions:
        "¿El mensaje contiene señales de emergencia, violencia, amenazas, riesgo o desborde emocional que ameriten mostrar inmediatamente la tarjeta fija de apoyo urgente?",
      criteria: {
        false:
          "Es un desahogo cotidiano o reflexión sin señales de riesgo inmediato, violencia ni solicitud de ayuda urgente.",
        true: "Menciona agresiones, amenazas, violencia, crisis emocional aguda, miedo por su seguridad o pide ayuda urgente para hablar con alguien.",
      },
    }),
  },
});

/**
 * Single-pass TypeSafe Jev System One decision schema that distinguishes an emotional catharsis
 * voice note (or urgent support request) from a normal operational/protocol question.
 */
export const TipoAudioPrompt = Decision.make({
  input: EntradaSentimiento,
  decisions: {
    tipo: Decision.classify({
      instructions:
        "Clasifica la intención principal de esta nota de voz transcrita enviada por un servidor público de Bogotá al asistente de WhatsApp.",
      criteria: {
        consulta:
          "Hace una pregunta operativa, práctica o informativa sobre un trámite, documento o cédula, protocolo del Manual de Servicio, normativa, entidad o uso de la plataforma (practicar en el simulador, ruta, sesiones, insignias, avisos) o saluda. Si pregunta '¿qué hago?' o '¿cómo le hago?' frente a un requisito o procedimiento ciudadano, es consulta.",
        catarsis:
          "Se desahoga emocionalmente o comparte cómo se siente en su jornada o semana (cansancio, estrés, frustración, agotamiento, rabia, tristeza, tranquilidad, orgullo, satisfacción, balance del día), relata un trato difícil o sobrecarga emocional para sentirse escuchado, o reporta una emergencia, amenaza, violencia o agresión.",
      },
    }),
  },
});

export interface ServicioAnalizadorSentimiento {
  /** Classifies whether a PII-redacted WhatsApp audio transcript is `catarsis` or a normal `consulta`. */
  readonly clasificarTipoAudio: (
    transcripcionSegura: string,
  ) => Effect.Effect<ClasificacionAudioWhatsapp>;
  /** Classifies sentiment, feeling, and satisfaction from a PII-redacted catharsis transcript. */
  readonly analizar: (transcripcionSegura: string) => Effect.Effect<AnalisisSentimientoCatarsis>;
}

export class AnalizadorSentimiento extends Context.Service<
  AnalizadorSentimiento,
  ServicioAnalizadorSentimiento
>()("@govtech/asistente/AnalizadorSentimiento") {}

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function redondearProbabilidad(valor: number): number {
  const acotado = Math.max(0, Math.min(1, valor));
  return Math.round(acotado * 1_000) / 1_000;
}

const PATRONES_URGENCIA: ReadonlyArray<RegExp> = [
  /\b(amenaz[oa]|golpe[oa]|agredi|agresion|violencia|arma|machete|cuchillo|navaja|punal|peligro|emergencia|me peg)\b/u,
  /\b(no puedo mas|no aguanto mas|me quiero morir|hacerme dano|crisis de panico|ataque de panico)\b/u,
  /\b(necesito hablar con alguien|necesito ayuda urgente|estoy desesperad[oa]|llorando sin parar)\b/u,
];

const PATRONES_CARGADO: ReadonlyArray<RegExp> = [
  /\b(estresad[oa]|agotad[oa]|abrumad[oa]|cargad[oa]|frustrad[oa]|cansad[oa]|desgastad[oa]|quemad[oa]|burnout)\b/u,
  /\b(muy dificil|pesad[oa]|duro|dura|horrible|terrible|mal trato|groser[oa]|insoportable|saturad[oa]|me grito|me insulto)\b/u,
  /\b(rabia|impotencia|triste|mal dia|semana terrible|semana pesada|sin apoyo|desbordad[oa])\b/u,
];

const PATRONES_POSITIVO: ReadonlyArray<RegExp> = [
  /\b(muy bien|super bien|content[oa]|feliz|satisfech[oa]|tranquil[oa]|motivad[oa]|orgullos[oa])\b/u,
  /\b(me fue bien|buen dia|buena semana|agradecid[oa]|me sirvio mucho|logre ayudar|excelente|genial)\b/u,
];

const PATRONES_REGULAR: ReadonlyArray<RegExp> = [
  /\b(regular|mas o menos|asi asi|normal|ni bien ni mal|altibajos|algo cansad[oa]|un poco pesad[oa])\b/u,
];

const PATRONES_REFLEXION_CATARSIS: ReadonlyArray<RegExp> = [
  /\b(catarsis|desahogar(me)?|sentirme escuchad[oa]|necesito que me escuchen)\b/u,
  /\b(me siento|me senti|estuve muy|estoy muy|tuve una jornada|tuve un dia|tuve una semana|mi jornada|mi semana)\b/u,
];

const PATRONES_CONSULTA_AUDIO: ReadonlyArray<RegExp> = [
  /\b(como le hago|como hago|que hago|que debo hacer|como atiendo|como atender|como le explico|como procedo|como responder)\b/u,
  /\b(cual es|cuales son|donde queda|cuando|cuanto|requisitos?|tramite(s)?|sin cita|sin documento|documento de identidad|no tiene documento|no se acuerda)\b/u,
  /\b(manual|protocolo(s)?|norma(tiva|s)?|ley(es)?|decreto|certificado|practicar|simulador|mi ruta|sesiones?|insignias?|avisos)\b/u,
  /^\s*(hola|buenos dias|buenas tardes|buenas noches)\b/u,
];

/**
 * Pure safety detector for urgent distress, threats, violence, or emergency signals (rule 6).
 * Runs deterministically even if external AI models are unavailable.
 */
export function detectarSenalUrgente(texto: string): boolean {
  const normalizado = normalizarTexto(texto);
  return PATRONES_URGENCIA.some((patron) => patron.test(normalizado));
}

/**
 * Deterministic Spanish fallback classifier that separates emotional catharsis voice notes from
 * normal operational/protocol queries when TypeSafe Jev is absent or temporarily unavailable.
 */
export function clasificarTipoAudioRespaldo(
  transcripcionSegura: string,
): ClasificacionAudioWhatsapp {
  if (detectarSenalUrgente(transcripcionSegura)) {
    return new ClasificacionAudioWhatsapp({
      tipo: "catarsis",
      confianza: 0.95,
      origen: "respaldo",
    });
  }

  const normalizado = normalizarTexto(transcripcionSegura);
  const tienePregunta = transcripcionSegura.includes("?");
  const golpesCatarsis =
    contarCoincidencias(normalizado, PATRONES_CARGADO) +
    contarCoincidencias(normalizado, PATRONES_POSITIVO) +
    contarCoincidencias(normalizado, PATRONES_REGULAR) +
    contarCoincidencias(normalizado, PATRONES_REFLEXION_CATARSIS);
  const golpesConsulta =
    contarCoincidencias(normalizado, PATRONES_CONSULTA_AUDIO) + (tienePregunta ? 1 : 0);

  if (golpesConsulta > 0 && golpesCatarsis === 0) {
    return new ClasificacionAudioWhatsapp({
      tipo: "consulta",
      confianza: 0.85,
      origen: "respaldo",
    });
  }

  if (golpesCatarsis > 0 && golpesConsulta === 0) {
    return new ClasificacionAudioWhatsapp({
      tipo: "catarsis",
      confianza: 0.85,
      origen: "respaldo",
    });
  }

  if (golpesConsulta > 0 && golpesCatarsis > 0) {
    const tipo: TipoAudioWhatsapp =
      tienePregunta || golpesConsulta > golpesCatarsis ? "consulta" : "catarsis";
    return new ClasificacionAudioWhatsapp({
      tipo,
      confianza: 0.72,
      origen: "respaldo",
    });
  }

  return new ClasificacionAudioWhatsapp({
    tipo: "consulta",
    confianza: 0.6,
    origen: "respaldo",
  });
}

function contarCoincidencias(texto: string, patrones: ReadonlyArray<RegExp>): number {
  return patrones.reduce((total, patron) => (patron.test(texto) ? total + 1 : total), 0);
}

const PUNTAJE_POR_NIVEL: Readonly<Record<NivelSatisfaccionCatarsis, number>> = {
  alta: 85,
  media: 55,
  baja: 25,
};

function puntajeDesdeProbabilidades(
  alta: number,
  media: number,
  baja: number,
  fallbackNivel: NivelSatisfaccionCatarsis,
): number {
  const suma = alta + media + baja;
  if (suma <= 0) {
    return PUNTAJE_POR_NIVEL[fallbackNivel];
  }
  const ponderado = (alta * 90 + media * 55 + baja * 20) / suma;
  return Math.max(1, Math.min(100, Math.round(ponderado)));
}

/**
 * Deterministic Spanish fallback sentiment classifier when `TYPESAFE_API_KEY` is absent or Jev is
 * temporarily unavailable. Keeps catharsis analysis functional and predictable offline.
 */
export function analizarSentimientoRespaldo(
  transcripcionSegura: string,
): AnalisisSentimientoCatarsis {
  const normalizado = normalizarTexto(transcripcionSegura);
  const urgente = detectarSenalUrgente(transcripcionSegura);
  const golpesNegativos = contarCoincidencias(normalizado, PATRONES_CARGADO);
  const golpesPositivos = contarCoincidencias(normalizado, PATRONES_POSITIVO);
  const golpesRegulares = contarCoincidencias(normalizado, PATRONES_REGULAR);

  if (urgente) {
    return new AnalisisSentimientoCatarsis({
      sentimiento: "negativo",
      sensacion: "necesito_hablar",
      satisfaccion: "baja",
      puntajeSatisfaccion: 20,
      confianza: 0.9,
      requiereApoyo: true,
      origen: "respaldo",
    });
  }

  if (golpesNegativos > golpesPositivos) {
    return new AnalisisSentimientoCatarsis({
      sentimiento: "negativo",
      sensacion: "cargado",
      satisfaccion: "baja",
      puntajeSatisfaccion: 32,
      confianza: 0.8,
      requiereApoyo: false,
      origen: "respaldo",
    });
  }

  if (golpesPositivos > golpesNegativos) {
    return new AnalisisSentimientoCatarsis({
      sentimiento: "positivo",
      sensacion: "bien",
      satisfaccion: "alta",
      puntajeSatisfaccion: 86,
      confianza: 0.82,
      requiereApoyo: false,
      origen: "respaldo",
    });
  }

  if (golpesRegulares > 0) {
    return new AnalisisSentimientoCatarsis({
      sentimiento: "neutro",
      sensacion: "regular",
      satisfaccion: "media",
      puntajeSatisfaccion: 58,
      confianza: 0.75,
      requiereApoyo: false,
      origen: "respaldo",
    });
  }

  return new AnalisisSentimientoCatarsis({
    sentimiento: "neutro",
    sensacion: "regular",
    satisfaccion: "media",
    puntajeSatisfaccion: 60,
    confianza: 0.65,
    requiereApoyo: false,
    origen: "respaldo",
  });
}

/**
 * Runs `SentimientoCatarsisPrompt` against any `DecisionModel` (TypeSafe Jev in production, or an
 * in-memory `DecisionModel` in tests) and translates probabilities into `AnalisisSentimientoCatarsis`.
 */
export function analizarSentimientoConDecisionModel(
  transcripcionSegura: string,
  modeloSolicitado?: string,
): Effect.Effect<AnalisisSentimientoCatarsis, never, DecisionModel.DecisionModel> {
  return DecisionModel.decide(SentimientoCatarsisPrompt, {
    input: { transcripcion: transcripcionSegura },
  }).pipe(
    Effect.map((respuesta) => {
      const { answers } = respuesta;
      const urgenteRegla = detectarSenalUrgente(transcripcionSegura);

      const sentimiento: SentimientoCatarsis = urgenteRegla
        ? "negativo"
        : answers.sentimiento.label;
      const sensacion: Sensacion = urgenteRegla ? "necesito_hablar" : answers.sensacion.label;
      const satisfaccion: NivelSatisfaccionCatarsis = urgenteRegla
        ? "baja"
        : answers.satisfaccion.label;

      const probAlta = answers.satisfaccion.probabilities.alta;
      const probMedia = answers.satisfaccion.probabilities.media;
      const probBaja = answers.satisfaccion.probabilities.baja;

      const puntajeSatisfaccion = urgenteRegla
        ? Math.min(25, puntajeDesdeProbabilidades(probAlta, probMedia, probBaja, satisfaccion))
        : puntajeDesdeProbabilidades(probAlta, probMedia, probBaja, satisfaccion);

      const confianzaSentimiento =
        answers.sentimiento.confidence ??
        answers.sentimiento.probabilities[answers.sentimiento.label];
      const confianza = redondearProbabilidad(confianzaSentimiento);
      const requiereApoyo =
        urgenteRegla ||
        sensacion === "necesito_hablar" ||
        answers.requiereApoyo.probability >= UMBRAL_APOYO;

      const modeloResuelto = respuesta.modelId ?? modeloSolicitado;
      const base = {
        sentimiento,
        sensacion,
        satisfaccion,
        puntajeSatisfaccion,
        confianza,
        requiereApoyo,
        origen: "jev" as const,
      };

      return modeloResuelto === undefined
        ? new AnalisisSentimientoCatarsis(base)
        : new AnalisisSentimientoCatarsis({ ...base, modelo: modeloResuelto });
    }),
    Effect.catch((error) =>
      Effect.logWarning(
        `Analizador de sentimientos Jev no disponible (${error.message}); se usa el clasificador de respaldo.`,
      ).pipe(Effect.as(analizarSentimientoRespaldo(transcripcionSegura))),
    ),
  );
}

/**
 * Runs `TipoAudioPrompt` against any `DecisionModel` (TypeSafe Jev in production, or an in-memory
 * `DecisionModel` in tests) to decide if a voice note is emotional `catarsis` or a normal `consulta`.
 * Urgent safety signals (rule 6) always classify deterministically as `catarsis` even if Jev fails.
 */
export function clasificarTipoAudioConDecisionModel(
  transcripcionSegura: string,
  modeloSolicitado?: string,
): Effect.Effect<ClasificacionAudioWhatsapp, never, DecisionModel.DecisionModel> {
  if (detectarSenalUrgente(transcripcionSegura)) {
    return Effect.succeed(
      new ClasificacionAudioWhatsapp({
        tipo: "catarsis",
        confianza: 0.95,
        origen: "respaldo",
      }),
    );
  }

  return DecisionModel.decide(TipoAudioPrompt, {
    input: { transcripcion: transcripcionSegura },
  }).pipe(
    Effect.map((respuesta) => {
      const { answers } = respuesta;
      const tipo: TipoAudioWhatsapp = answers.tipo.label;
      const probabilidad = answers.tipo.probabilities[tipo];
      const confianza = redondearProbabilidad(answers.tipo.confidence ?? probabilidad);
      const modeloResuelto = respuesta.modelId ?? modeloSolicitado;
      const base = {
        tipo,
        confianza,
        origen: "jev" as const,
      };
      return modeloResuelto === undefined
        ? new ClasificacionAudioWhatsapp(base)
        : new ClasificacionAudioWhatsapp({ ...base, modelo: modeloResuelto });
    }),
    Effect.catch((error) =>
      Effect.logWarning(
        `Clasificador de intención de audio Jev no disponible (${error.message}); se usa el clasificador de respaldo.`,
      ).pipe(Effect.as(clasificarTipoAudioRespaldo(transcripcionSegura))),
    ),
  );
}

/**
 * Builds a warm, individualized WhatsApp reply after the public servant consents to analyzing
 * their catharsis (either explicitly now or via remembered prior consent), including the fixed
 * urgent support card when needed (rule 6).
 */
export function construirRespuestaPersonalizadaCatarsis(
  analisis: AnalisisSentimientoCatarsis,
  appWebUrl?: string,
  opciones?: { readonly consentimientoPrevio?: boolean },
): string {
  const consentimientoPrevio = opciones?.consentimientoPrevio === true;
  const baseUrl =
    appWebUrl === undefined
      ? undefined
      : appWebUrl.endsWith("/")
        ? appWebUrl.slice(0, -1)
        : appWebUrl;
  const enlaceCatarsis = baseUrl === undefined ? undefined : `${baseUrl}/?vista=catarsis`;
  const enlacePracticar = baseUrl === undefined ? undefined : `${baseUrl}/?vista=practicar`;

  if (analisis.requiereApoyo || analisis.sensacion === "necesito_hablar") {
    const apertura = consentimientoPrevio
      ? "Recibí tu nota de voz y la guardé en tu espacio privado de Catarsis. Notamos que estás pasando por un momento muy exigente y tu bienestar es primero."
      : "Gracias por confiar en nosotros y autorizar este registro. Notamos que estás pasando por un momento muy exigente y tu bienestar es primero.";
    const cierre =
      enlaceCatarsis === undefined
        ? "Tu catarsis quedó guardada en tu espacio privado de Catarsis."
        : `También puedes abrir tu espacio privado de Catarsis aquí: ${enlaceCatarsis}`;
    return [apertura, "", TARJETA_AYUDA_URGENTE_WHATSAPP, "", cierre].join("\n");
  }

  if (analisis.sensacion === "cargado" || analisis.sentimiento === "negativo") {
    const apertura = consentimientoPrevio
      ? "Recibí tu nota de voz y la guardé en tu espacio privado de Catarsis (sumando tu voz de forma anónima y agregada según tu autorización previa)."
      : "Gracias por autorizarlo. Registramos tu catarsis para acompañarte mejor y sumar tu voz de forma anónima y agregada.";
    const sugerencia =
      enlacePracticar === undefined
        ? "Si quieres ensayar una conversación difícil a tu ritmo o desahogarte más, entra a tu plataforma Ruta del Cuidador."
        : `Si quieres ensayar una conversación retadora a tu ritmo, puedes practicar aquí: ${enlacePracticar}`;
    return [
      apertura,
      "Percibimos una carga importante en lo que nos cuentas: date un respiro breve si puedes y recuerda que no tienes que cargar todo solo.",
      sugerencia,
    ].join("\n");
  }

  if (analisis.sensacion === "bien" || analisis.sentimiento === "positivo") {
    const apertura = consentimientoPrevio
      ? "Recibí tu nota de voz y la guardé en tu espacio privado de Catarsis. Nos alegra sentir un balance positivo en lo que compartiste."
      : "Gracias por autorizarlo. Nos alegra sentir un balance positivo en lo que compartiste.";
    const sugerencia =
      enlaceCatarsis === undefined
        ? "Puedes revisar o borrar tus catarsis cuando quieras en la sección Catarsis."
        : `Puedes revisar o borrar tus catarsis cuando quieras en Catarsis: ${enlaceCatarsis}`;
    return [
      apertura,
      "Tu aporte ya alimenta los indicadores agregados de bienestar (sin mostrar tu texto ni tu nombre) y nos ayuda a personalizar tu acompañamiento.",
      sugerencia,
    ].join("\n");
  }

  const apertura = consentimientoPrevio
    ? "Recibí tu nota de voz y la guardé en tu espacio privado de Catarsis. Registramos tu nivel de bienestar y satisfacción de forma anónima y agregada según tu autorización previa."
    : "Gracias por autorizarlo. Guardamos tu nivel de bienestar y satisfacción de forma anónima y agregada para acompañarte mejor.";
  const sugerencia =
    enlaceCatarsis === undefined
      ? "Puedes revisar o borrar tu catarsis cuando quieras en la sección Catarsis."
      : `Puedes ver tus registros privados o compartir una mejora en Catarsis: ${enlaceCatarsis}`;
  return [apertura, sugerencia].join("\n");
}

/** Builds an `AnalizadorSentimiento` layer backed by any `DecisionModel` in context (ideal for tests). */
export function AnalizadorSentimientoConDecisionModelLive(
  modeloSolicitado?: string,
): Layer.Layer<AnalizadorSentimiento, never, DecisionModel.DecisionModel> {
  return Layer.effect(
    AnalizadorSentimiento,
    Effect.gen(function* () {
      const contexto = yield* Effect.context<DecisionModel.DecisionModel>();
      return {
        clasificarTipoAudio: (transcripcionSegura) =>
          clasificarTipoAudioConDecisionModel(transcripcionSegura, modeloSolicitado).pipe(
            Effect.provideContext(contexto),
          ),
        analizar: (transcripcionSegura) =>
          analizarSentimientoConDecisionModel(transcripcionSegura, modeloSolicitado).pipe(
            Effect.provideContext(contexto),
          ),
      };
    }),
  );
}

/** Local heuristic sentiment analyzer layer with zero network calls. */
export const AnalizadorSentimientoRespaldoLive: Layer.Layer<AnalizadorSentimiento> = Layer.succeed(
  AnalizadorSentimiento,
  {
    clasificarTipoAudio: (transcripcionSegura) =>
      Effect.succeed(clasificarTipoAudioRespaldo(transcripcionSegura)),
    analizar: (transcripcionSegura) =>
      Effect.succeed(analizarSentimientoRespaldo(transcripcionSegura)),
  },
);

function crearCapaDecisionTypeSafe(
  config: ConfiguracionTypeSafe,
): Layer.Layer<DecisionModel.DecisionModel> {
  const cliente = TypeSafeClient.layer({
    apiKey: Redacted.make(config.apiKey),
    apiUrl: config.apiUrl,
  });

  return TypeSafeDecisionModel.layer({ model: config.modelo }).pipe(
    Layer.provide(cliente),
    Layer.provide(FetchHttpClient.layer),
  );
}

/**
 * Production sentiment analyzer layer: uses TypeSafe AI Jev System One via `@effect/ai-typesafe`
 * when `TYPESAFE_API_KEY` is configured, degrading cleanly to the local Spanish classifier on
 * missing key, timeout, or network error.
 */
export const AnalizadorSentimientoLive: Layer.Layer<AnalizadorSentimiento, never, AsistenteConfig> =
  Layer.effect(
    AnalizadorSentimiento,
    Effect.gen(function* () {
      const config = yield* AsistenteConfig;
      const typesafe = config.typesafe;

      if (typesafe === undefined) {
        return {
          clasificarTipoAudio: (transcripcionSegura) =>
            Effect.succeed(clasificarTipoAudioRespaldo(transcripcionSegura)),
          analizar: (transcripcionSegura) =>
            Effect.succeed(analizarSentimientoRespaldo(transcripcionSegura)),
        };
      }

      const capaDecision = crearCapaDecisionTypeSafe(typesafe);
      const esperaMaxima = Duration.millis(typesafe.timeoutMs);

      return {
        clasificarTipoAudio: (transcripcionSegura) =>
          clasificarTipoAudioConDecisionModel(transcripcionSegura, typesafe.modelo).pipe(
            Effect.provide(capaDecision),
            Effect.timeoutOrElse({
              duration: esperaMaxima,
              orElse: () =>
                Effect.logWarning(
                  `Clasificador de intención de audio Jev excedió ${String(typesafe.timeoutMs)} ms; se usa el clasificador de respaldo.`,
                ).pipe(Effect.as(clasificarTipoAudioRespaldo(transcripcionSegura))),
            }),
          ),
        analizar: (transcripcionSegura) =>
          analizarSentimientoConDecisionModel(transcripcionSegura, typesafe.modelo).pipe(
            Effect.provide(capaDecision),
            Effect.timeoutOrElse({
              duration: esperaMaxima,
              orElse: () =>
                Effect.logWarning(
                  `Analizador de sentimientos Jev excedió ${String(typesafe.timeoutMs)} ms; se usa el clasificador de respaldo.`,
                ).pipe(Effect.as(analizarSentimientoRespaldo(transcripcionSegura))),
            }),
          ),
      };
    }),
  );
