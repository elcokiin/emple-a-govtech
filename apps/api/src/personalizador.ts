import {
  type ConfiguracionAsistente,
  crearCapaModeloAzure,
  leerConfiguracionAsistente,
} from "@govtech/asistente";
import { type EntradaAdaptacion, TEMAS, borradorAdaptacionPorReglas } from "@govtech/catalogo";
import {
  BorradorAdaptacion,
  DiapositivaAdaptada,
  EjemploEntidad,
  MAX_DIAPOSITIVAS_ADAPTACION,
  MAX_EJEMPLOS_ADAPTACION,
  MAX_NOTAS_ADAPTACION,
  type ProveedorIa,
  type ProveedorPersonalizacion,
} from "@govtech/domain/catalogo";
import { ocultarDatosPersonales } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as LanguageModel from "effect/ai/LanguageModel";

const ESPERA_MAXIMA = Duration.seconds(25);
const MAX_TOKENS_PERSONALIZACION = 1800;
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MODELO_CLAUDE_DEFECTO = "claude-sonnet-5-5";

const INSTRUCCIONES = `Eres el asistente pedagógico de la Ruta del Cuidador (Alcaldía de Bogotá).
Un líder de una entidad distrital quiere contextualizar un material oficial del catálogo (PDF, PPTX
o DOCX) para la realidad de su entidad antes de programar una sesión o curso.

Reglas obligatorias:
1. NUNCA inventes procedimientos, requisitos, normas ni plazos oficiales. El procedimiento sigue
   siendo el de la fuente oficial del catálogo; tu trabajo es contextualizar ejemplos, lenguaje
   cercano a los trámites de la entidad y notas prácticas de atención.
2. Escribe en español de Colombia, en lenguaje claro, sin nombres propios de personas reales.
3. No incluyas datos personales ni juzgues a grupos poblacionales; el ánimo ciudadano viene de la
   situación, nunca del grupo poblacional.
4. Responde SOLO con un objeto JSON con estas claves exactas:
{
  "tituloAdaptado": string (máx. 180 caracteres),
  "resumenContextual": string (máx. 1200 caracteres),
  "ejemplosEntidad": [{"situacion": string, "aplicacion": string}] (2 a 3 ejemplos concretos de la entidad),
  "notasPracticas": [string] (3 a 5 pautas accionables para los servidores),
  "diapositivas": [{"titulo": string, "puntos": [string, ...]}] (3 a 5 secciones/diapositivas claras)
}`;

const RespuestaAdaptacionIa = Schema.Struct({
  tituloAdaptado: Schema.NonEmptyString,
  resumenContextual: Schema.NonEmptyString,
  ejemplosEntidad: Schema.Array(EjemploEntidad),
  notasPracticas: Schema.Array(Schema.NonEmptyString),
  diapositivas: Schema.Array(DiapositivaAdaptada),
});

const RespuestaClaude = Schema.Struct({
  content: Schema.Array(
    Schema.Struct({
      type: Schema.String,
      text: Schema.optionalKey(Schema.String),
    }),
  ),
});

const leerRespuesta = Schema.decodeUnknownOption(Schema.fromJsonString(RespuestaAdaptacionIa));
const leerRespuestaClaude = Schema.decodeUnknownEffect(Schema.fromJsonString(RespuestaClaude));

const objetoEn = (texto: string) => {
  const inicio = texto.indexOf("{");
  const fin = texto.lastIndexOf("}");
  return inicio === -1 || fin <= inicio ? "" : texto.slice(inicio, fin + 1);
};

const recortar = (texto: string, limite: number) =>
  texto.length <= limite ? texto : `${texto.slice(0, limite - 1).trimEnd()}…`;

const nombreTema = (codigo: string) =>
  TEMAS.find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

const textoEnv = (valor: string | undefined): string | undefined => {
  const limpio = valor?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
};

export interface ConfigPersonalizador {
  readonly proveedorDefecto: ProveedorPersonalizacion;
  readonly anthropicApiKey: string | undefined;
  readonly anthropicModelo: string;
  readonly foundry: ConfiguracionAsistente;
}

const leerProveedor = (valor: string | undefined): ProveedorPersonalizacion => {
  const normalizado = textoEnv(valor)?.toLowerCase();
  if (normalizado === "claude" || normalizado === "foundry" || normalizado === "auto") {
    return normalizado;
  }
  return "auto";
};

/**
 * Reads server-side provider settings from env:
 * - `PERSONALIZADOR_PROVEEDOR`: `auto` | `claude` | `foundry` (default `auto`)
 * - `ANTHROPIC_API_KEY` + optional `ANTHROPIC_MODELO_PERSONALIZADOR`
 * - `AZURE_FOUNDRY_API_KEY` + `AZURE_FOUNDRY_ENDPOINT` + `AZURE_FOUNDRY_DEPLOYMENT`
 */
export const leerConfigPersonalizador = (env: {
  readonly [clave: string]: string | undefined;
}): ConfigPersonalizador => ({
  proveedorDefecto: leerProveedor(env["PERSONALIZADOR_PROVEEDOR"]),
  anthropicApiKey: textoEnv(env["ANTHROPIC_API_KEY"]),
  anthropicModelo: textoEnv(env["ANTHROPIC_MODELO_PERSONALIZADOR"]) ?? MODELO_CLAUDE_DEFECTO,
  foundry: leerConfiguracionAsistente({ ...env }),
});

/**
 * Resolves the concrete AI provider to call for a request, or `undefined` when neither is
 * configured (falling back to deterministic rules).
 */
export const resolverProveedorIa = (
  preferencia: ProveedorPersonalizacion | undefined,
  config: ConfigPersonalizador,
): ProveedorIa | undefined => {
  const elegido =
    preferencia === undefined || preferencia === "auto" ? config.proveedorDefecto : preferencia;
  const hayClaude = config.anthropicApiKey !== undefined;
  const hayFoundry = config.foundry.apiKey !== undefined;
  if (elegido === "claude") {
    return hayClaude ? "claude" : undefined;
  }
  if (elegido === "foundry") {
    return hayFoundry ? "foundry" : undefined;
  }
  if (hayClaude) {
    return "claude";
  }
  if (hayFoundry) {
    return "foundry";
  }
  return undefined;
};

/**
 * Validates the AI response and anchors `fuenteOficial` to the catalog's own `fuenteRef` so the
 * model can never fabricate or replace an official reference (rule 3).
 */
export const validarBorradorIa = (
  texto: string,
  entrada: EntradaAdaptacion,
  proveedorIa: ProveedorIa = "foundry",
): Option.Option<BorradorAdaptacion> =>
  Option.flatMap(leerRespuesta(objetoEn(texto)), (respuesta) => {
    const diapositivas = respuesta.diapositivas.slice(0, MAX_DIAPOSITIVAS_ADAPTACION);
    const ejemplos = respuesta.ejemplosEntidad.slice(0, MAX_EJEMPLOS_ADAPTACION);
    const notas = respuesta.notasPracticas.slice(0, MAX_NOTAS_ADAPTACION);
    if (diapositivas.length === 0 && ejemplos.length === 0) {
      return Option.none();
    }
    return Option.some(
      new BorradorAdaptacion({
        contenidoId: entrada.contenido.id,
        formatoExportacion: entrada.formatoExportacion,
        tituloAdaptado: recortar(respuesta.tituloAdaptado.trim(), 180),
        resumenContextual: recortar(respuesta.resumenContextual.trim(), 1200),
        ejemplosEntidad: ejemplos,
        notasPracticas: notas,
        diapositivas,
        fuenteOficial: entrada.contenido.fuenteRef,
        origen: "ia",
        extractoOriginalUsado: entrada.extractoOriginal.trim().length > 0,
        proveedorIa,
      }),
    );
  });

const describir = (entrada: EntradaAdaptacion) => {
  const { contenido, entidad, objetivo, formatoExportacion, temasPorReforzar, extractoOriginal } =
    entrada;
  return [
    `Entidad: ${entidad.nombre} (${entidad.codigo})`,
    `Descripción de la entidad: ${entidad.descripcion || "Sin descripción adicional"}`,
    `Trámites frecuentes: ${
      entidad.tramitesFrecuentes.length === 0
        ? "No especificados"
        : entidad.tramitesFrecuentes.join("; ")
    }`,
    `Canales principales: ${
      entidad.canalesPrincipales.length === 0
        ? "No especificados"
        : entidad.canalesPrincipales.join(", ")
    }`,
    `Población que atiende con frecuencia: ${entidad.poblacionFrecuente || "Ciudadanía general"}`,
    `Temas por reforzar en la entidad: ${
      temasPorReforzar.length === 0
        ? "Sin datos suficientes"
        : temasPorReforzar.map((tema) => `${tema} (${nombreTema(tema)})`).join(", ")
    }`,
    `Objetivo de la sesión/curso del líder: ${
      objetivo.trim() === "" ? "No especificado" : ocultarDatosPersonales(objetivo)
    }`,
    `Formato de salida deseado: ${formatoExportacion.toUpperCase()}`,
    `Material oficial del catálogo: ${contenido.codigo} — ${contenido.titulo} (${contenido.tipo})`,
    `Descripción oficial: ${contenido.descripcion}`,
    `Fuente oficial (debe permanecer intacta): ${contenido.fuenteRef}`,
    extractoOriginal.trim() === ""
      ? "Extracto del archivo original: no disponible (usa el título y descripción oficiales)."
      : `Extracto del archivo original:\n${ocultarDatosPersonales(extractoOriginal)}`,
  ].join("\n");
};

export interface ServicioPersonalizador {
  /**
   * Produces a structured contextualized draft for an entity using the selected AI provider
   * (Claude or Azure AI Foundry) when configured; otherwise falls back to deterministic rules.
   */
  readonly personalizar: (
    entrada: EntradaAdaptacion,
    preferencia?: ProveedorPersonalizacion,
  ) => Effect.Effect<BorradorAdaptacion>;
}

export class Personalizador extends Context.Service<Personalizador, ServicioPersonalizador>()(
  "@govtech/api/Personalizador",
) {}

/** Reads Claude (`ANTHROPIC_*`) and Azure Foundry (`AZURE_FOUNDRY_*`) settings from `process.env`. */
export const PersonalizadorLive = Layer.sync(Personalizador, () => {
  const config = leerConfigPersonalizador(process.env);

  const preguntarFoundry = (entrada: EntradaAdaptacion) =>
    Effect.gen(function* () {
      const capa = yield* crearCapaModeloAzure(config.foundry, MAX_TOKENS_PERSONALIZACION);
      const respuesta = yield* LanguageModel.generateText({
        prompt: [
          { role: "system", content: INSTRUCCIONES },
          { role: "user", content: describir(entrada) },
        ],
      }).pipe(Effect.provide(capa), Effect.timeout(ESPERA_MAXIMA));
      return validarBorradorIa(respuesta.text, entrada, "foundry");
    }).pipe(
      Effect.tapError((error) =>
        Effect.logWarning(`Personalización sin IA (Azure Foundry): ${String(error)}`),
      ),
      Effect.orElseSucceed(() => Option.none<BorradorAdaptacion>()),
    );

  const preguntarClaude = (entrada: EntradaAdaptacion) =>
    Effect.gen(function* () {
      const apiKey = config.anthropicApiKey;
      if (apiKey === undefined) {
        return Option.none<BorradorAdaptacion>();
      }
      const textoCrudo = yield* Effect.tryPromise({
        try: async () => {
          const respuesta = await fetch(ANTHROPIC_URL, {
            method: "POST",
            headers: {
              "x-api-key": apiKey,
              "anthropic-version": ANTHROPIC_VERSION,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              model: config.anthropicModelo,
              max_tokens: MAX_TOKENS_PERSONALIZACION,
              system: INSTRUCCIONES,
              messages: [{ role: "user", content: describir(entrada) }],
            }),
          });
          if (!respuesta.ok) {
            throw new Error(`Anthropic respondió ${respuesta.status}`);
          }
          return await respuesta.text();
        },
        catch: (causa) => new Error(`No se pudo consultar Claude: ${String(causa)}`),
      }).pipe(Effect.timeout(ESPERA_MAXIMA));
      const decodificada = yield* leerRespuestaClaude(textoCrudo);
      const texto = decodificada.content
        .filter((bloque) => bloque.type === "text" && bloque.text !== undefined)
        .map((bloque) => bloque.text ?? "")
        .join("\n");
      return validarBorradorIa(texto, entrada, "claude");
    }).pipe(
      Effect.tapError((error) =>
        Effect.logWarning(`Personalización sin IA (Claude): ${String(error)}`),
      ),
      Effect.orElseSucceed(() => Option.none<BorradorAdaptacion>()),
    );

  const preguntarSegunProveedor = (
    proveedor: ProveedorIa | undefined,
    entrada: EntradaAdaptacion,
  ): Effect.Effect<Option.Option<BorradorAdaptacion>> => {
    switch (proveedor) {
      case "claude":
        return preguntarClaude(entrada);
      case "foundry":
        return preguntarFoundry(entrada);
      case undefined:
        return Effect.succeed(Option.none<BorradorAdaptacion>());
    }
  };

  return Personalizador.of({
    personalizar: (entrada, preferencia) =>
      Effect.gen(function* () {
        const proveedor = resolverProveedorIa(preferencia, config);
        const deIa = yield* preguntarSegunProveedor(proveedor, entrada);
        return Option.getOrElse(deIa, () => borradorAdaptacionPorReglas(entrada));
      }),
  });
});
