import type * as McpSchema from "effect/ai/McpSchema";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

/**
 * Maps Croma MCP tool prefixes to readable official database / entity names in Spanish so
 * administrative charts can aggregate queries by source without exposing any citizen data.
 */
const PREFIJOS_FUENTES_CROMA: ReadonlyArray<readonly [string, string]> = [
  ["suit_", "Trámites SUIT"],
  ["gov_pages_", "Páginas de trámites"],
  ["funcion_publica_pep_", "Función Pública (PEP)"],
  ["funcion_publica_", "Función Pública (Gestor Normativo)"],
  ["hacienda_municipal_", "Hacienda municipal"],
  ["bogota_datos_", "Datos Abiertos Bogotá"],
  ["bogota_agenda_", "Agenda Cultural de Bogotá"],
  ["transmilenio_", "TransMilenio"],
  ["metro_bogota_", "Metro de Bogotá"],
  ["dascd_", "DASCD Bogotá"],
  ["sigep_", "SIGEP II"],
  ["dnp_", "DNP (Sisbén)"],
  ["terridata_", "DNP TerriData"],
  ["dane_microdata_", "DANE Microdatos"],
  ["dane_", "DANE"],
  ["secop_", "SECOP"],
  ["rues_", "RUES"],
  ["rama_judicial_", "Rama Judicial"],
  ["sidn_", "SIDN Rama Judicial"],
  ["corte_constitucional_", "Corte Constitucional"],
  ["corte_suprema_", "Corte Suprema de Justicia"],
  ["consejo_estado_", "Consejo de Estado"],
  ["samai_", "SAMAI / Consejo de Estado"],
  ["dian_trade_", "DIAN Comercio Exterior"],
  ["dian_arancel_", "DIAN Arancel"],
  ["dian_facturacion_", "DIAN Facturación Electrónica"],
  ["dian_muisca_", "DIAN Muisca"],
  ["dian_", "DIAN"],
  ["vuce_", "VUCE"],
  ["invima_", "INVIMA"],
  ["snies_", "SNIES (MinEducación)"],
  ["mineducacion_", "Ministerio de Educación"],
  ["icfes_", "ICFES"],
  ["igac_transactions_", "IGAC Transacciones"],
  ["igac_", "IGAC Catastro"],
  ["upra_", "UPRA"],
  ["simit_", "SIMIT"],
  ["runt_", "RUNT"],
  ["rndc_", "RNDC"],
  ["ansv_", "ANSV"],
  ["adres_", "ADRES"],
  ["ruaf_", "RUAF"],
  ["rethus_", "ReTHUS"],
  ["ssf_", "Superintendencia del Subsidio Familiar"],
  ["registraduria_", "Registraduría"],
  ["registro_civil_", "Registro Civil"],
  ["policia_rnmc_", "Policía Nacional (RNMC)"],
  ["policia_", "Policía Nacional"],
  ["procuraduria_", "Procuraduría"],
  ["contraloria_", "Contraloría"],
  ["contaduria_chip_", "Contaduría (CHIP)"],
  ["contaduria_", "Contaduría General"],
  ["fiscalia_", "Fiscalía General"],
  ["redam_", "REDAM"],
  ["supersociedades_", "Supersociedades"],
  ["superfinanciera_", "Superfinanciera"],
  ["simev_", "SIMEV"],
  ["sic_", "SIC"],
  ["banrep_", "Banco de la República"],
  ["ideam_", "IDEAM"],
  ["siata_", "SIATA"],
  ["ancp_cce_", "Colombia Compra Eficiente (ANCP-CCE)"],
  ["cndj_", "CNDJ"],
  ["imprenta_", "Imprenta Nacional"],
  ["anm_", "Agencia Nacional de Minería"],
  ["creg_", "CREG"],
  ["copnia_", "COPNIA"],
  ["sirna_", "SIRNA"],
  ["jcc_", "Junta Central de Contadores"],
  ["cpae_", "CPAE"],
  ["conalpe_", "CONALPE"],
  ["cpnaa_", "CPNAA"],
  ["ccb_", "Cámara de Comercio de Bogotá"],
  ["cvlac_", "CvLAC"],
  ["sicaac_", "SICAAC"],
  ["comision_verdad_", "Comisión de la Verdad"],
  ["bancolombia_", "Bancolombia"],
  ["web_search", "Búsqueda web (Croma)"],
  ["extract_", "Extracción web (Croma)"],
];

/** Colombian and Bogotá tool prefixes get a small score bonus. */
const PREFIJOS_COLOMBIA: ReadonlySet<string> = new Set(
  PREFIJOS_FUENTES_CROMA.filter(
    ([prefijo]) => prefijo !== "web_search" && prefijo !== "extract_",
  ).map(([prefijo]) => prefijo),
);

function capitalizarSegmento(segmento: string): string {
  if (segmento === "") {
    return "Croma";
  }
  return segmento.slice(0, 1).toUpperCase() + segmento.slice(1);
}

/** Resolves a human-readable database/source name from any Croma MCP tool name. */
export function fuenteDeHerramientaCroma(herramienta: string): string {
  const normalizado = herramienta.trim().toLowerCase();
  for (const [prefijo, etiqueta] of PREFIJOS_FUENTES_CROMA) {
    if (normalizado.startsWith(prefijo)) {
      return etiqueta;
    }
  }
  const primerSegmento = normalizado.split("_")[0] ?? "";
  return capitalizarSegmento(primerSegmento);
}

function esFuenteColombia(herramienta: string): boolean {
  const normalizado = herramienta.trim().toLowerCase();
  for (const prefijo of PREFIJOS_COLOMBIA) {
    if (normalizado.startsWith(prefijo)) {
      return true;
    }
  }
  return false;
}

const PropiedadJsonSchema = Schema.Struct({
  type: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
  enum: Schema.optional(Schema.Array(Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]))),
  description: Schema.optional(Schema.String),
  items: Schema.optional(
    Schema.Struct({
      type: Schema.optional(Schema.String),
    }),
  ),
});

const EntradaJsonSchema = Schema.Struct({
  properties: Schema.optional(Schema.Record(Schema.String, PropiedadJsonSchema)),
  required: Schema.optional(Schema.Array(Schema.String)),
});

const decodificarEntradaSchema = Schema.decodeUnknownOption(EntradaJsonSchema);

function tipoTsDePropiedad(prop: typeof PropiedadJsonSchema.Type): string {
  if (prop.enum !== undefined && prop.enum.length > 0) {
    return prop.enum.map((valor) => JSON.stringify(valor)).join(" | ");
  }

  const tipo = prop.type;
  if (tipo === undefined) {
    return "unknown";
  }
  if (!Predicate.isString(tipo)) {
    return tipo.map(mapearTipoJson).join(" | ");
  }
  if (tipo === "array") {
    const interno = prop.items?.type !== undefined ? mapearTipoJson(prop.items.type) : "unknown";
    return `${interno}[]`;
  }
  return mapearTipoJson(tipo);
}

function mapearTipoJson(tipo: string): string {
  switch (tipo) {
    case "string":
      return "string";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "null":
      return "null";
    case "object":
      return "Record<string, unknown>";
    case "array":
      return "unknown[]";
    default:
      return "unknown";
  }
}

/**
 * Renders a compact TypeScript call signature for a Croma MCP tool from its JSON Schema so
 * the model writes accurate Code Mode calls without loading raw JSON Schemas into every turn.
 */
export function generarFirmaTs(herramienta: McpSchema.Tool): string {
  const esquema = decodificarEntradaSchema(herramienta.inputSchema);
  if (Option.isNone(esquema) || esquema.value.properties === undefined) {
    return `croma.${herramienta.name}(input?: Record<string, unknown>): Promise<unknown>`;
  }

  const requeridos = new Set(esquema.value.required ?? []);
  const campos = Object.entries(esquema.value.properties).map(([clave, prop]) => {
    const opcional = requeridos.has(clave) ? "" : "?";
    return `${clave}${opcional}: ${tipoTsDePropiedad(prop)}`;
  });

  if (campos.length === 0) {
    return `croma.${herramienta.name}(): Promise<unknown>`;
  }

  const entradaOpcional = requeridos.size === 0 ? "?" : "";
  return `croma.${herramienta.name}(input${entradaOpcional}: { ${campos.join("; ")} }): Promise<unknown>`;
}

export interface HerramientaCromaDescubierta {
  readonly nombre: string;
  readonly fuente: string;
  readonly descripcion: string;
  readonly firmaTs: string;
}

const STOPWORDS = new Set([
  "de",
  "la",
  "el",
  "en",
  "los",
  "las",
  "del",
  "por",
  "para",
  "con",
  "una",
  "uno",
  "que",
  "sobre",
  "como",
  "cual",
  "the",
  "and",
  "for",
  "from",
]);

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function terminosDe(consulta: string): ReadonlyArray<string> {
  const tokens = normalizarTexto(consulta)
    .split(/[^a-z0-9]+/u)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
  return Array.from(new Set(tokens));
}

function describirCorto(texto: string | undefined): string {
  if (!Predicate.isString(texto)) {
    return "";
  }
  const limpio = texto.replace(/\s+/gu, " ").trim();
  return limpio.length > 220 ? `${limpio.slice(0, 217)}...` : limpio;
}

/** Scope filter applied to Croma progressive discovery based on the Jev router decision. */
export type FiltroFuentesCroma = "todo" | "datos_oficiales" | "web";

/** True when a Croma tool performs live web search or web page extraction. */
export function esHerramientaWebCroma(herramienta: string): boolean {
  const normalizado = herramienta.trim().toLowerCase();
  return normalizado.startsWith("web_search") || normalizado.startsWith("extract_");
}

function filtrarPorAlcance(
  herramientas: ReadonlyArray<McpSchema.Tool>,
  filtro: FiltroFuentesCroma,
): ReadonlyArray<McpSchema.Tool> {
  if (filtro === "todo") {
    return herramientas;
  }
  const seleccionadas =
    filtro === "web"
      ? herramientas.filter((item) => esHerramientaWebCroma(item.name))
      : herramientas.filter((item) => !esHerramientaWebCroma(item.name));
  return seleccionadas.length > 0 ? seleccionadas : herramientas;
}

/**
 * Progressive discovery over Croma's full MCP catalog. Scores every tool lexically against its
 * name, resolved Spanish source name, title and description, and returns only the top matches
 * with compact TypeScript signatures.
 */
export function buscarHerramientasCroma(
  herramientas: ReadonlyArray<McpSchema.Tool>,
  consulta: string,
  limite = 8,
  filtro: FiltroFuentesCroma = "todo",
): ReadonlyArray<HerramientaCromaDescubierta> {
  const tope = Math.max(1, Math.min(15, Math.round(limite)));
  const candidatas = filtrarPorAlcance(herramientas, filtro);
  const terminos = terminosDe(consulta);
  const evaluadas: Array<{
    readonly puntaje: number;
    readonly herramienta: McpSchema.Tool;
    readonly fuente: string;
  }> = [];

  for (const herramienta of candidatas) {
    const fuente = fuenteDeHerramientaCroma(herramienta.name);
    const nombreNorm = normalizarTexto(herramienta.name);
    const fuenteNorm = normalizarTexto(fuente);
    const tituloNorm = normalizarTexto(herramienta.title ?? "");
    const descNorm = normalizarTexto(herramienta.description ?? "");

    let puntaje = 0;
    if (terminos.length === 0) {
      puntaje = filtro === "web" ? 2 : esFuenteColombia(herramienta.name) ? 2 : 1;
    } else {
      for (const termino of terminos) {
        if (nombreNorm.includes(termino)) {
          puntaje += 5;
        }
        if (fuenteNorm.includes(termino)) {
          puntaje += 5;
        }
        if (tituloNorm.includes(termino)) {
          puntaje += 3;
        }
        if (descNorm.includes(termino)) {
          puntaje += 2;
        }
      }
      if (puntaje > 0 && esFuenteColombia(herramienta.name)) {
        puntaje += 1;
      }
    }

    if (puntaje > 0) {
      evaluadas.push({ puntaje, herramienta, fuente });
    }
  }

  if (evaluadas.length === 0 && filtro === "web") {
    for (const herramienta of candidatas) {
      evaluadas.push({
        puntaje: 1,
        herramienta,
        fuente: fuenteDeHerramientaCroma(herramienta.name),
      });
    }
  }

  evaluadas.sort((a, b) => {
    if (b.puntaje !== a.puntaje) {
      return b.puntaje - a.puntaje;
    }
    return a.herramienta.name.localeCompare(b.herramienta.name);
  });

  return evaluadas.slice(0, tope).map(({ herramienta, fuente }) => ({
    nombre: herramienta.name,
    fuente,
    descripcion: describirCorto(herramienta.description),
    firmaTs: generarFirmaTs(herramienta),
  }));
}
