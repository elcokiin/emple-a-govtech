import * as TypeSafeClient from "@effect/ai-typesafe/TypeSafeClient";
import * as TypeSafeDecisionModel from "@effect/ai-typesafe/TypeSafeDecisionModel";
import {
  DecisionEnrutamiento,
  type FuenteDatosRequerida,
  type RutaServidor,
} from "@govtech/domain/asistente";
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

const UMBRAL_FUENTE = 0.5;
const UMBRAL_SEGUIMIENTO = 0.5;
const UMBRAL_CONFIANZA_RUTA_SEGUIMIENTO = 0.45;

/** Input payload sent to TypeSafe Jev (always PII-redacted before routing). */
export const EntradaEnrutamiento = Schema.Struct({
  mensaje: Schema.String,
});

/**
 * Single-pass TypeSafe Jev System One decision schema (`Choice` + `Noul` probabilities):
 * 1. Routes the prompt across the web screens available to the `servidor` role.
 * 2. Classifies which data sources are required (`catalogo`, `datos_oficiales`, `web`) so the
 *    assistant only binds and queries the tools actually needed for the turn.
 * 3. Decides whether to send a dedicated second WhatsApp message linking the matching screen.
 */
export const EnrutamientoPrompt = Decision.make({
  input: EntradaEnrutamiento,
  decisions: {
    ruta: Decision.classify({
      instructions:
        "Clasifica a qué ruta de la plataforma Cuidadores de Bogotá (rol servidor público) corresponde mejor la intención principal del mensaje.",
      criteria: {
        practicar:
          "Quiere practicar en caliente, ensayar una conversación difícil, hacer role-play o entrenar en el simulador con un ciudadano simulado por chat o voz.",
        catarsis:
          "Quiere hacer catarsis, sentirse escuchado, desahogarse, expresar carga emocional o estrés tras una atención, hablar con alguien sobre cómo se siente o proponer mejoras de los cursos (no aplica si solo pregunta cómo resolver un trámite, requisito o procedimiento ciudadano).",
        temas:
          "Quiere estudiar o consultar el catálogo formativo: protocolos del Manual V3, tarjetas de lenguaje claro, microcursos, materiales de apoyo o principios del servicio.",
        ruta: "Pregunta por su ruta de aprendizaje, su siguiente parada o paso, su avance por ciclos o sus días de racha.",
        sesiones:
          "Pregunta por sesiones en vivo, talleres programados, agenda de capacitaciones o inscripciones a sesiones.",
        insignias: "Pregunta por sus insignias, logros, reconocimientos o hitos alcanzados.",
        historial:
          "Quiere revisar sus prácticas anteriores, intentos previos o la retroalimentación privada de sus simulaciones.",
        avisos:
          "Quiere activar, desactivar, pausar o configurar recordatorios o avisos por WhatsApp.",
        ninguna:
          "Es un saludo breve o una consulta puntual de trámite, norma o dato externo que se responde directo sin llevar a una pantalla específica.",
      },
    }),
    requiereCatalogo: Decision.probability({
      instructions:
        "¿Responder bien a este mensaje requiere consultar el catálogo interno de Cuidadores de Bogotá (Manual de Servicio a la Ciudadanía V3, protocolos de atención, principios del servicio, competencias, tarjetas o microcursos)?",
      criteria: {
        false:
          "No necesita consultar el catálogo ni el Manual V3 (por ejemplo, saludo, dato externo de otra entidad, desahogo puro o navegación simple).",
        true: "Sí necesita consultar protocolos del Manual V3, principios del servicio, criterios de lenguaje claro o contenidos del catálogo.",
      },
    }),
    requiereDatosOficiales: Decision.probability({
      instructions:
        "¿Responder bien a este mensaje requiere consultar bases de datos oficiales externas de Colombia o Bogotá (como trámites SUIT, normas en Función Pública, DANE, TransMilenio, DIAN, IGAC, SECOP, RUNT, Sisbén o Datos Abiertos Bogotá)?",
      criteria: {
        false: "No requiere consultar bases de datos oficiales externas ni registros de entidades.",
        true: "Sí requiere consultar trámites, plazos, requisitos, normas, leyes, entidades o datos oficiales estructurados externos (Croma).",
      },
    }),
    requiereWeb: Decision.probability({
      instructions:
        "¿Responder bien a este mensaje requiere buscar o extraer información actualizada directamente en páginas web públicas externas (noticias recientes, horarios vigentes, avisos de portales de otras entidades o contenido web en vivo)?",
      criteria: {
        false:
          "No necesita búsqueda ni extracción web externa (tampoco aplica si solo pregunta cuál es la web, el enlace o el portal de esta plataforma Cuidadores/Emple-a).",
        true: "Sí necesita búsqueda web o extracción de información actualizada desde una página web pública externa.",
      },
    }),
    enviarSeguimiento: Decision.probability({
      instructions:
        "¿Conviene enviar un segundo mensaje en WhatsApp invitando al servidor a abrir la pantalla correspondiente de la plataforma web (por ejemplo, el simulador para practicar en caliente o Catarsis para desahogarse y sentirse escuchado)?",
      criteria: {
        false: "Basta con una sola respuesta directa en WhatsApp sin mensaje adicional.",
        true: "Sí aporta valor enviar un segundo mensaje corto con la invitación y el acceso a la pantalla correspondiente.",
      },
    }),
  },
});

/** Tool-routing selection derived from a `DecisionEnrutamiento`. */
export interface SeleccionHerramientas {
  readonly usarCatalogo: boolean;
  readonly usarDatosOficiales: boolean;
  readonly usarWeb: boolean;
}

export interface ServicioEnrutadorPrompt {
  /** Classifies a PII-redacted prompt into a web route, required data sources, and follow-up flag. */
  readonly clasificar: (mensajeSeguro: string) => Effect.Effect<DecisionEnrutamiento>;
}

export class EnrutadorPrompt extends Context.Service<EnrutadorPrompt, ServicioEnrutadorPrompt>()(
  "@govtech/asistente/EnrutadorPrompt",
) {}

/** Converts a routing decision into explicit tool activation flags for the assistant turn. */
export function seleccionHerramientasDe(decision: DecisionEnrutamiento): SeleccionHerramientas {
  return {
    usarCatalogo: decision.fuentesRequeridas.includes("catalogo"),
    usarDatosOficiales: decision.fuentesRequeridas.includes("datos_oficiales"),
    usarWeb: decision.fuentesRequeridas.includes("web"),
  };
}

function redondearProbabilidad(valor: number): number {
  const acotado = Math.max(0, Math.min(1, valor));
  return Math.round(acotado * 1_000) / 1_000;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function coincideAlguno(textoNormalizado: string, patrones: ReadonlyArray<RegExp>): boolean {
  return patrones.some((patron) => patron.test(textoNormalizado));
}

const PATRONES_PRACTICAR: ReadonlyArray<RegExp> = [
  /\bpracticar\b/u,
  /\bpractica en caliente\b/u,
  /\ben caliente\b/u,
  /\bsimulador\b/u,
  /\bsimular\b/u,
  /\bensayar\b/u,
  /\brole\s*-?\s*play\b/u,
  /\bciudadano simulado\b/u,
  /\bdona gloria\b/u,
];

const PATRONES_CATARSIS: ReadonlyArray<RegExp> = [
  /\bcatarsis\b/u,
  /\bsentirme escuchad[oa]\b/u,
  /\bnecesito que me escuchen\b/u,
  /\bquiero hablar con alguien\b/u,
  /\bnecesito hablar con alguien\b/u,
  /\bdesahogar(me)?\b/u,
  /\bestoy (muy )?(cargad[oa]|estresad[oa]|agotad[oa]|abrumad[oa]|mal|triste)\b/u,
  /\bsobrecarga emocional\b/u,
  /\bsituacion (dificil|retadora|dura|pesada)\b/u,
  /\bme (siento|senti) (mal|cargad[oa]|estresad[oa]|agotad[oa]|solo|sola)\b/u,
];

const PATRONES_AVISOS: ReadonlyArray<RegExp> = [
  /\b(activar|desactivar|pausar|cancelar|configurar)\b.*\b(aviso|avisos|recordatorio|recordatorios)\b/u,
  /\brecordatorio(s)? de whatsapp\b/u,
  /\bavisos por whatsapp\b/u,
];

const PATRONES_HISTORIAL: ReadonlyArray<RegExp> = [
  /\bmis practicas\b/u,
  /\bhistorial de practicas\b/u,
  /\bdevolucion(es)?\b/u,
  /\bretroalimentacion anterior\b/u,
];

const PATRONES_INSIGNIAS: ReadonlyArray<RegExp> = [
  /\binsignia(s)?\b/u,
  /\blogro(s)?\b/u,
  /\breconocimiento(s)?\b/u,
];

const PATRONES_SESIONES: ReadonlyArray<RegExp> = [
  /\bsesion(es)?\b/u,
  /\btaller(es)?\b/u,
  /\bcapacitacion(es)?\b/u,
  /\binscrib(ir|irme|cion)\b/u,
];

const PATRONES_RUTA: ReadonlyArray<RegExp> = [
  /\bmi ruta\b/u,
  /\bruta de aprendizaje\b/u,
  /\bracha\b/u,
  /\bsiguiente parada\b/u,
  /\bcomodines\b/u,
];

const PATRONES_CATALOGO: ReadonlyArray<RegExp> = [
  /\bcatalogo\b/u,
  /\bmanual\b/u,
  /\bprotocolo(s)?\b/u,
  /\bmicrocurso(s)?\b/u,
  /\btarjeta(s)?\b/u,
  /\bprincipio(s)? del servicio\b/u,
  /\blenguaje claro\b/u,
  /\bcompetencia(s)?\b/u,
  /\bsin cita\b/u,
  /\bcuidadores\b/u,
  /\bno bien explicado\b/u,
  /\b(sin documento|documento de identidad|cedula|sin papeles)\b/u,
  /\bcomo (atiendo|atender|le explico|responder|manejo|le hago|hago)\b/u,
];

const PATRONES_DATOS_OFICIALES: ReadonlyArray<RegExp> = [
  /\bsuit\b/u,
  /\btramite(s)?\b/u,
  /\bcertificado\b/u,
  /\bplazo(s)?\b/u,
  /\brequisito(s)?\b/u,
  /\bleyes?\b/u,
  /\bdecreto\b/u,
  /\bresolucion\b/u,
  /\bnorma(tiva|s)?\b/u,
  /\bfuncion publica\b/u,
  /\btransmilenio\b/u,
  /\bdane\b/u,
  /\bdian\b/u,
  /\bigac\b/u,
  /\bsecop\b/u,
  /\bsisben\b/u,
  /\brunt\b/u,
  /\bsimit\b/u,
  /\bpredial\b/u,
  /\buso del suelo\b/u,
  /\bdatos abiertos\b/u,
  /\bsecretaria\b/u,
  /\bentidad\b/u,
];

const PATRONES_WEB: ReadonlyArray<RegExp> = [
  /\bpagina web\b/u,
  /\bsitio web\b/u,
  /\bportal web\b/u,
  /\bnoticias?\b/u,
  /\bhoy\b.*\b(horario|cierre|alerta|novedad)\b/u,
  /\benlace oficial\b/u,
  /\binternet\b/u,
  /\bweb\b/u,
  /https?:\/\//u,
];

/**
 * Deterministic Spanish fallback classifier used when `TYPESAFE_API_KEY` is absent or when
 * TypeSafe Jev is temporarily unreachable. Keeps routing behavior predictable offline.
 */
export function clasificarRespaldo(mensajeSeguro: string): DecisionEnrutamiento {
  const normalizado = normalizarTexto(mensajeSeguro);

  const esPracticar = coincideAlguno(normalizado, PATRONES_PRACTICAR);
  const esCatarsis = coincideAlguno(normalizado, PATRONES_CATARSIS);
  const esAvisos = coincideAlguno(normalizado, PATRONES_AVISOS);
  const esHistorial = coincideAlguno(normalizado, PATRONES_HISTORIAL);
  const esInsignias = coincideAlguno(normalizado, PATRONES_INSIGNIAS);
  const esSesiones = coincideAlguno(normalizado, PATRONES_SESIONES);
  const esRuta = coincideAlguno(normalizado, PATRONES_RUTA);
  const esCatalogo = coincideAlguno(normalizado, PATRONES_CATALOGO);
  const esDatos = coincideAlguno(normalizado, PATRONES_DATOS_OFICIALES);
  const esWeb = coincideAlguno(normalizado, PATRONES_WEB);

  let ruta: RutaServidor = "ninguna";
  if (esPracticar) {
    ruta = "practicar";
  } else if (esCatarsis) {
    ruta = "catarsis";
  } else if (esAvisos) {
    ruta = "avisos";
  } else if (esHistorial) {
    ruta = "historial";
  } else if (esInsignias) {
    ruta = "insignias";
  } else if (esSesiones) {
    ruta = "sesiones";
  } else if (esRuta) {
    ruta = "ruta";
  } else if (
    /\b(explorar|ver|abrir)\b.*\b(catalogo|temas|microcursos|materiales|protocolos)\b/u.test(
      normalizado,
    )
  ) {
    ruta = "temas";
  }

  const fuentesRequeridas: Array<FuenteDatosRequerida> = [];
  const necesitaCatalogo = esCatalogo || ruta === "temas";
  const necesitaDatosOficiales = esDatos;
  const necesitaWeb = esWeb;

  if (necesitaCatalogo) {
    fuentesRequeridas.push("catalogo");
  }
  if (necesitaDatosOficiales) {
    fuentesRequeridas.push("datos_oficiales");
  }
  if (necesitaWeb) {
    fuentesRequeridas.push("web");
  }

  const enviarSeguimiento = ruta !== "ninguna";

  return new DecisionEnrutamiento({
    ruta,
    confianzaRuta: ruta === "ninguna" ? 0.6 : 0.85,
    fuentesRequeridas,
    probabilidadCatalogo: necesitaCatalogo ? 0.85 : 0.1,
    probabilidadDatosOficiales: necesitaDatosOficiales ? 0.85 : 0.1,
    probabilidadWeb: necesitaWeb ? 0.85 : 0.1,
    enviarSeguimiento,
    origen: "respaldo",
  });
}

/**
 * Runs the `EnrutamientoPrompt` decision definition against any `DecisionModel` (TypeSafe Jev
 * in production, or an in-memory `DecisionModel` in tests) and translates probabilities into a
 * validated `DecisionEnrutamiento`.
 */
export function clasificarConDecisionModel(
  mensajeSeguro: string,
  modeloSolicitado?: string,
): Effect.Effect<DecisionEnrutamiento, never, DecisionModel.DecisionModel> {
  return DecisionModel.decide(EnrutamientoPrompt, {
    input: { mensaje: mensajeSeguro },
  }).pipe(
    Effect.map((respuesta) => {
      const { answers } = respuesta;
      const ruta: RutaServidor = answers.ruta.label;
      const probabilidadRuta = answers.ruta.probabilities[ruta];
      const confianzaRuta = redondearProbabilidad(answers.ruta.confidence ?? probabilidadRuta);

      const probabilidadCatalogo = redondearProbabilidad(answers.requiereCatalogo.probability);
      const probabilidadDatosOficiales = redondearProbabilidad(
        answers.requiereDatosOficiales.probability,
      );
      const probabilidadWeb = redondearProbabilidad(answers.requiereWeb.probability);

      const fuentesRequeridas: Array<FuenteDatosRequerida> = [];
      if (probabilidadCatalogo >= UMBRAL_FUENTE) {
        fuentesRequeridas.push("catalogo");
      }
      if (probabilidadDatosOficiales >= UMBRAL_FUENTE) {
        fuentesRequeridas.push("datos_oficiales");
      }
      if (probabilidadWeb >= UMBRAL_FUENTE) {
        fuentesRequeridas.push("web");
      }

      const rutaPrioritariaSeguimiento = ruta === "practicar" || ruta === "catarsis";
      const enviarSeguimiento =
        ruta !== "ninguna" &&
        confianzaRuta >= UMBRAL_CONFIANZA_RUTA_SEGUIMIENTO &&
        (rutaPrioritariaSeguimiento || answers.enviarSeguimiento.probability >= UMBRAL_SEGUIMIENTO);

      const modeloResuelto = respuesta.modelId ?? modeloSolicitado;

      const base = {
        ruta,
        confianzaRuta,
        fuentesRequeridas,
        probabilidadCatalogo,
        probabilidadDatosOficiales,
        probabilidadWeb,
        enviarSeguimiento,
        origen: "jev" as const,
      };

      return modeloResuelto === undefined
        ? new DecisionEnrutamiento(base)
        : new DecisionEnrutamiento({ ...base, modelo: modeloResuelto });
    }),
    Effect.catch((error) =>
      Effect.logWarning(
        `Enrutador Jev no disponible (${error.message}); se usa el clasificador de respaldo.`,
      ).pipe(Effect.as(clasificarRespaldo(mensajeSeguro))),
    ),
  );
}

const ETIQUETA_RUTA: Record<Exclude<RutaServidor, "ninguna">, string> = {
  practicar: "Practicar (simulador)",
  catarsis: "Catarsis",
  temas: "Explorar catálogo",
  ruta: "Mi ruta de aprendizaje",
  sesiones: "Sesiones",
  insignias: "Mis insignias",
  historial: "Mis prácticas privadas",
  avisos: "Avisos por WhatsApp",
};

function urlDeRuta(
  appWebUrl: string | undefined,
  vista: Exclude<RutaServidor, "ninguna">,
): string | undefined {
  if (appWebUrl === undefined) {
    return undefined;
  }
  const base = appWebUrl.endsWith("/") ? appWebUrl.slice(0, -1) : appWebUrl;
  return `${base}/?vista=${vista}`;
}

/**
 * Builds the optional second WhatsApp message guiding the public servant to the matched
 * `servidor` web route (such as the live practice simulator or Catarsis).
 */
export function construirMensajeSeguimiento(
  decision: DecisionEnrutamiento,
  appWebUrl: string | undefined,
): string | undefined {
  if (!decision.enviarSeguimiento || decision.ruta === "ninguna") {
    return undefined;
  }

  const vista = decision.ruta;
  const enlace = urlDeRuta(appWebUrl, vista);
  const destino =
    enlace === undefined
      ? `en la sección ${ETIQUETA_RUTA[vista]} de la plataforma web Ruta del Cuidador.`
      : `aquí: ${enlace}`;

  switch (vista) {
    case "practicar":
      return `Si quieres practicar en caliente con un ciudadano simulado (por chat o por voz) y recibir retroalimentación privada, puedes hacerlo ${destino}`;
    case "catarsis":
      return `Si quieres un espacio seguro y privado para hacer catarsis, compartir cómo te has sentido, registrar una situación retadora o abrir la tarjeta de apoyo si necesitas hablar con alguien, puedes entrar a Catarsis ${destino}`;
    case "temas":
      return `Si quieres revisar los protocolos del Manual V3, tarjetas, material de apoyo y microcursos del catálogo, puedes explorarlos ${destino}`;
    case "ruta":
      return `Puedes ver tu ruta de aprendizaje, tu siguiente parada y tu racha ${destino}`;
    case "sesiones":
      return `Puedes consultar las sesiones programadas e inscribirte ${destino}`;
    case "insignias":
      return `Puedes consultar tus insignias y avances privados ${destino}`;
    case "historial":
      return `Puedes revisar tus prácticas anteriores y tus devoluciones privadas ${destino}`;
    case "avisos":
      return `Puedes activar o desactivar tus avisos por WhatsApp ${destino}`;
  }
}

/**
 * Produces concise routing guidance appended to the generative model's system prompt so it
 * aligns its answer with the Jev classification and product rules.
 */
export function construirGuiaEnrutamiento(
  decision: DecisionEnrutamiento,
  fuentesConectadas = true,
): string {
  const notas: Array<string> = [];

  if (decision.ruta === "practicar") {
    notas.push(
      "El enrutador detectó que el servidor quiere practicar en caliente en el simulador: dale una orientación breve y clara, sin inventar enlaces (el sistema enviará un segundo mensaje con el acceso al simulador).",
    );
  } else if (decision.ruta === "catarsis") {
    notas.push(
      "El enrutador detectó que el servidor quiere hacer catarsis, sentirse escuchado o compartir una situación difícil: responde con calidez y respeto, sin diagnosticar ni reemplazar apoyo psicológico, sin deducir estrés clínico y sin inventar enlaces (el sistema enviará un segundo mensaje invitándolo a Catarsis).",
    );
  } else if (decision.ruta !== "ninguna" && decision.enviarSeguimiento) {
    notas.push(
      `El enrutador identificó la sección "${ETIQUETA_RUTA[decision.ruta]}" de la plataforma: responde de forma concisa sin inventar enlaces porque el sistema enviará un segundo mensaje con el acceso.`,
    );
  }

  if (decision.fuentesRequeridas.length === 0) {
    notas.push(
      "No necesitas consultar bases de datos externas para este turno; responde directamente con claridad y dentro del marco de Cuidadores de Bogotá.",
    );
  } else if (!fuentesConectadas) {
    notas.push(
      "Este turno no tiene herramientas conectadas para consultar fuentes; si la respuesta depende del Manual V3 o de un dato oficial, dilo y sugiere escalar en vez de inventar.",
    );
  } else {
    const descripciones: Array<string> = [];
    if (decision.fuentesRequeridas.includes("catalogo")) {
      descripciones.push("el catálogo/Manual V3 de Cuidadores (herramientas MCP institucionales)");
    }
    if (decision.fuentesRequeridas.includes("datos_oficiales")) {
      descripciones.push(
        "bases de datos oficiales externas mediante Croma (`croma_buscar` + `croma_ejecutar`)",
      );
    }
    if (decision.fuentesRequeridas.includes("web")) {
      descripciones.push(
        "búsqueda o extracción web en Croma (`web_search` / `extract_*` vía `croma_buscar` + `croma_ejecutar`)",
      );
    }
    notas.push(
      `Fuentes priorizadas por el enrutador para este turno: ${descripciones.join(", ")}. Consúltalas antes de responder y cita fuente y fecha.`,
    );
  }

  return notas.join(" ");
}

/** Builds an `EnrutadorPrompt` layer backed by any `DecisionModel` in context (great for tests). */
export function EnrutadorConDecisionModelLive(
  modeloSolicitado?: string,
): Layer.Layer<EnrutadorPrompt, never, DecisionModel.DecisionModel> {
  return Layer.effect(
    EnrutadorPrompt,
    Effect.gen(function* () {
      const contexto = yield* Effect.context<DecisionModel.DecisionModel>();
      return {
        clasificar: (mensajeSeguro) =>
          clasificarConDecisionModel(mensajeSeguro, modeloSolicitado).pipe(
            Effect.provideContext(contexto),
          ),
      };
    }),
  );
}

/** Local heuristic router layer with zero network calls. */
export const EnrutadorRespaldoLive: Layer.Layer<EnrutadorPrompt> = Layer.succeed(EnrutadorPrompt, {
  clasificar: (mensajeSeguro) => Effect.succeed(clasificarRespaldo(mensajeSeguro)),
});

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
 * Production router layer: calls TypeSafe AI's Jev System One model via `@effect/ai-typesafe`
 * when `TYPESAFE_API_KEY` is configured, with a bounded timeout and clean degradation to the
 * local fallback classifier if the key is missing or TypeSafe is temporarily unavailable.
 */
export const EnrutadorPromptLive: Layer.Layer<EnrutadorPrompt, never, AsistenteConfig> =
  Layer.effect(
    EnrutadorPrompt,
    Effect.gen(function* () {
      const config = yield* AsistenteConfig;
      const typesafe = config.typesafe;

      if (typesafe === undefined) {
        return {
          clasificar: (mensajeSeguro) => Effect.succeed(clasificarRespaldo(mensajeSeguro)),
        };
      }

      const capaDecision = crearCapaDecisionTypeSafe(typesafe);
      const esperaMaxima = Duration.millis(typesafe.timeoutMs);

      return {
        clasificar: (mensajeSeguro) =>
          clasificarConDecisionModel(mensajeSeguro, typesafe.modelo).pipe(
            Effect.provide(capaDecision),
            Effect.timeoutOrElse({
              duration: esperaMaxima,
              orElse: () =>
                Effect.logWarning(
                  `Enrutador Jev excedió ${String(typesafe.timeoutMs)} ms; se usa el clasificador de respaldo.`,
                ).pipe(Effect.as(clasificarRespaldo(mensajeSeguro))),
            }),
          ),
      };
    }),
  );
