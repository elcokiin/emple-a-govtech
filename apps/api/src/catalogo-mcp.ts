import {
  ARBOL_MATRIZ_2026,
  COMPETENCIAS,
  cargarSemillaPublicada,
} from "@govtech/catalogo/semilla-estatica";
import {
  Canal,
  Ciclo,
  CodigoEje,
  CodigoTema,
  ContenidoNoEncontrado,
  Dificultad,
  ProtocoloConCasos,
  TipoRecurso,
  type Competencia,
  type Contenido,
  type EjeConTemas,
  type FiltroCasos,
  type FiltroContenidos,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as McpProtocol from "effect/ai/McpProtocol";
import * as McpSchema from "effect/ai/McpSchema";
import * as McpServer from "effect/ai/McpServer";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import {
  COMPETENCIAS_MANUAL,
  FECHA_MANUAL_V3,
  PRINCIPIOS_SERVICIO,
  SECCIONES_MANUAL_V3,
  URL_MANUAL_V3,
  VERSION_MANUAL_V3,
  type CompetenciaManual,
  type PrincipioServicio,
  type SeccionManualV3,
} from "./manual-v3.ts";

/**
 * Read-only Streamable HTTP MCP server exposing Cuidadores de la Confianza's published knowledge:
 * Manual de Servicio a la Ciudadanía V3 (general framework, 11 principles, 6 competencies),
 * protocols, practice cases, Reto Diario cards, micro-courses, teaching materials, and the 2026
 * training matrix.
 *
 * Runtime-agnostic: Bun servers back `FuenteCatalogoMcp` with PostgreSQL (`FuenteCatalogoPostgresLive`),
 * while Cloudflare Workers back it with the bundled published seed (`FuenteCatalogoSemillaLive`).
 * Every answer carries explicit source, section/version, and date so the assistant cites Cuidadores
 * instead of inventing procedures.
 */

const LIMITE_RESULTADOS = 6;
const MAXIMO_FRAGMENTO = 320;

const SIN_FUENTE =
  "No inventes el procedimiento: dile al servidor que no hay una fuente publicada en Cuidadores y remítelo a su entidad o al equipo de Cuidadores.";

const CATALOGO_NO_DISPONIBLE =
  "La consulta al catálogo de Cuidadores falló. No inventes el procedimiento: dile al servidor que la fuente no respondió y remítelo a su entidad.";

export class ErrorFuenteCatalogo extends Schema.TaggedError<ErrorFuenteCatalogo>()(
  "ErrorFuenteCatalogo",
  { motivo: Schema.String },
) {}

/** Read-only catalog provider consumed by the MCP tools (PostgreSQL or bundled static seed). */
export interface ServicioFuenteCatalogoMcp {
  readonly listarPublicados: (
    filtro: FiltroContenidos,
  ) => Effect.Effect<ReadonlyArray<Contenido>, ErrorFuenteCatalogo>;
  readonly obtenerProtocolo: (
    codigo: string,
  ) => Effect.Effect<ProtocoloConCasos, ContenidoNoEncontrado | ErrorFuenteCatalogo>;
  readonly listarCasos: (
    filtro: FiltroCasos,
  ) => Effect.Effect<ReadonlyArray<Contenido>, ErrorFuenteCatalogo>;
  readonly listarArbol: Effect.Effect<ReadonlyArray<EjeConTemas>, ErrorFuenteCatalogo>;
  readonly listarCompetencias: Effect.Effect<ReadonlyArray<Competencia>, ErrorFuenteCatalogo>;
}

export class FuenteCatalogoMcp extends Context.Service<
  FuenteCatalogoMcp,
  ServicioFuenteCatalogoMcp
>()("@govtech/api/FuenteCatalogoMcp") {}

const disponible = (efecto: Effect.Effect<string, ErrorFuenteCatalogo>): Effect.Effect<string> =>
  efecto.pipe(Effect.catchTag("ErrorFuenteCatalogo", () => Effect.succeed(CATALOGO_NO_DISPONIBLE)));

/** Stop words dropped before keyword scoring. */
const PALABRAS_VACIAS: ReadonlySet<string> = new Set([
  "como",
  "cual",
  "cuales",
  "cuando",
  "donde",
  "para",
  "pero",
  "porque",
  "que",
  "quien",
  "quiero",
  "saber",
  "sobre",
  "tengo",
  "tiene",
  "todo",
  "todos",
  "unos",
  "unas",
  "del",
  "las",
  "los",
  "una",
  "uno",
  "con",
  "por",
  "sus",
  "este",
  "esta",
  "estos",
  "estas",
  "hay",
  "ser",
  "debe",
  "debo",
  "hacer",
  "hago",
]);

const normalizar = (texto: string): string =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const PATRON_CODIGO = /\b[\p{Letter}]{1,4}-\d+(?:\.\d+)?\b/gu;

const tokenizar = (texto: string): ReadonlyArray<string> => {
  const limpio = normalizar(texto);
  const codigos = limpio.match(PATRON_CODIGO) ?? [];
  const palabras = limpio
    .split(/[^\p{Letter}\p{Number}]+/gu)
    .filter((palabra) => palabra.length > 0);
  return codigos.length === 0 ? palabras : [...codigos, ...palabras];
};

const terminosDe = (consulta: string): ReadonlyArray<string> => {
  const vistos = new Set<string>();
  const limpio = normalizar(consulta);
  const codigos = limpio.match(PATRON_CODIGO) ?? [];
  for (const codigo of codigos) {
    vistos.add(codigo);
  }
  const resto = limpio.replace(PATRON_CODIGO, " ");
  for (const palabra of resto.split(/[^\p{Letter}\p{Number}]+/gu)) {
    if (palabra.length === 0 || PALABRAS_VACIAS.has(palabra)) {
      continue;
    }
    if (palabra.length >= 3 || /\d/u.test(palabra)) {
      vistos.add(palabra);
    }
  }
  return [...vistos];
};

const raizSimple = (palabra: string): string => {
  if (palabra.length >= 6 && palabra.endsWith("es")) {
    return palabra.slice(0, -2);
  }
  if (palabra.length >= 5 && palabra.endsWith("s")) {
    return palabra.slice(0, -1);
  }
  return palabra;
};

const coincideTermino = (palabras: ReadonlyArray<string>, termino: string): boolean => {
  const raiz = raizSimple(termino);
  return palabras.some((palabra) => {
    if (palabra === termino) {
      return true;
    }
    if (termino.length >= 4 && (palabra.startsWith(termino) || palabra.startsWith(raiz))) {
      return true;
    }
    return false;
  });
};

const calcularPuntaje = (
  textoTitulo: string,
  textoCuerpo: string,
  terminos: ReadonlyArray<string>,
): number => {
  if (terminos.length === 0) {
    return -1;
  }
  const palabrasTitulo = tokenizar(textoTitulo);
  const palabrasCuerpo = tokenizar(`${textoTitulo} ${textoCuerpo}`);

  let coincidencias = 0;
  let puntaje = 0;
  for (const termino of terminos) {
    const enTitulo = coincideTermino(palabrasTitulo, termino);
    const enCuerpo = enTitulo || coincideTermino(palabrasCuerpo, termino);
    if (enCuerpo) {
      coincidencias += 1;
      puntaje += enTitulo ? 4 : 1;
    }
  }

  const minimoRequerido = terminos.length <= 2 ? terminos.length : Math.ceil(terminos.length * 0.6);
  if (coincidencias < minimoRequerido) {
    return -1;
  }
  return coincidencias === terminos.length ? puntaje + 6 : puntaje;
};

const recortar = (texto: string, maximo: number = MAXIMO_FRAGMENTO): string =>
  texto.length <= maximo ? texto : `${texto.slice(0, maximo).trimEnd()}…`;

const citarContenido = (contenido: Contenido): string =>
  `Fuente: ${contenido.fuenteRef} · versión ${contenido.version} · actualizado el ${contenido.actualizadoEn.slice(0, 10)}`;

const citarManual = (fuente: string, fecha: string): string =>
  `Fuente: ${fuente} · versión ${VERSION_MANUAL_V3} · fecha ${fecha}`;

const esMaterial = Schema.is(TipoRecurso);

const textoBuscableContenido = (contenido: Contenido): string =>
  `${contenido.codigo} ${contenido.titulo} ${contenido.descripcion} ${contenido.fuenteRef} ${JSON.stringify(contenido.cuerpo)}`;

const resumenContenido = (contenido: Contenido): string => {
  const cuerpo = contenido.cuerpo;
  if (contenido.descripcion.trim() !== "") {
    return recortar(contenido.descripcion);
  }
  if (cuerpo.tipo === "protocolo") {
    return recortar(cuerpo.definicion);
  }
  if (cuerpo.tipo === "tarjeta") {
    return recortar(`${cuerpo.enunciado} — ${cuerpo.explicacion}`);
  }
  if (cuerpo.tipo === "curso") {
    return recortar(cuerpo.objetivoAprendizaje);
  }
  if (cuerpo.tipo === "caso") {
    return recortar(cuerpo.situacion);
  }
  return recortar(contenido.titulo);
};

const renderResultadoContenido = (contenido: Contenido, indice: number): string =>
  [
    `${indice}. [${contenido.tipo}] ${contenido.codigo} · ${contenido.titulo}`,
    `   ${citarContenido(contenido)}`,
    `   ${resumenContenido(contenido)}`,
  ].join("\n");

const renderResultadoPrincipio = (principio: PrincipioServicio, indice: number): string =>
  [
    `${indice}. [principio] ${principio.nombre} (${principio.seccion})`,
    `   ${citarManual(principio.fuente, principio.fecha)}`,
    `   ${principio.aplicacion}`,
  ].join("\n");

const renderResultadoSeccion = (seccion: SeccionManualV3, indice: number): string =>
  [
    `${indice}. [manual] ${seccion.titulo} (${seccion.seccion})`,
    `   ${citarManual(seccion.fuente, seccion.fecha)}`,
    `   ${recortar(seccion.resumen)}`,
  ].join("\n");

const renderResultadoCompetencia = (competencia: CompetenciaManual, indice: number): string =>
  [
    `${indice}. [manual] Competencia: ${competencia.nombre} (${competencia.seccion})`,
    `   ${citarManual(competencia.fuente, competencia.fecha)}`,
    `   ${competencia.descripcion}`,
  ].join("\n");

const renderCaso = (caso: Contenido): string => {
  const cuerpo = caso.cuerpo;
  if (cuerpo.tipo !== "caso") {
    return `- ${caso.codigo} · ${caso.titulo} (${citarContenido(caso)})`;
  }
  const lineas = [
    `- ${caso.codigo} · ${caso.titulo} (protocolo ${cuerpo.protocoloCodigo}, canal ${cuerpo.canal}, dificultad ${cuerpo.dificultad})`,
    `  ${citarContenido(caso)}`,
    `  Ciudadano/a: ${cuerpo.personaCiudadano}`,
    `  Situación: ${cuerpo.situacion}`,
    `  Acción esperada: ${cuerpo.accionEsperada}`,
  ];
  if (cuerpo.erroresComunes.length > 0) {
    lineas.push(`  Errores comunes: ${cuerpo.erroresComunes.join("; ")}`);
  }
  return lineas.join("\n");
};

const renderTarjeta = (tarjeta: Contenido): string => {
  const cuerpo = tarjeta.cuerpo;
  if (cuerpo.tipo !== "tarjeta") {
    return `- ${tarjeta.codigo} · ${tarjeta.titulo} (${citarContenido(tarjeta)})`;
  }
  const protocolo = cuerpo.protocoloCodigo === null ? "general" : cuerpo.protocoloCodigo;
  const correctas = new Set(cuerpo.correctas);
  const opciones = cuerpo.opciones.map(
    (opcion) => `    ${opcion.id}) ${opcion.texto}${correctas.has(opcion.id) ? " [correcta]" : ""}`,
  );
  return [
    `- ${tarjeta.codigo} · ${tarjeta.titulo} (protocolo ${protocolo}, tema ${tarjeta.clasificacion.tema})`,
    `  ${citarContenido(tarjeta)}`,
    `  Enunciado: ${cuerpo.enunciado}`,
    ...opciones,
    `  Explicación: ${cuerpo.explicacion}`,
  ].join("\n");
};

const renderMicrocurso = (
  curso: Contenido,
  indiceContenidos: ReadonlyMap<string, Contenido>,
): string => {
  const cuerpo = curso.cuerpo;
  if (cuerpo.tipo !== "curso") {
    return `- ${curso.codigo} · ${curso.titulo} (${citarContenido(curso)})`;
  }
  const lineas = [
    `- ${curso.codigo} · ${curso.titulo} (tema ${curso.clasificacion.tema}, ciclo ${curso.clasificacion.ciclo}, ${curso.duracionMin} min)`,
    `  ${citarContenido(curso)}`,
    `  Objetivo: ${cuerpo.objetivoAprendizaje}`,
    `  Criterio de finalización: ${cuerpo.criterioFinalizacion}`,
  ];
  if (curso.descripcion.trim() !== "") {
    lineas.push(`  Descripción: ${curso.descripcion}`);
  }
  if (cuerpo.lecciones.length > 0) {
    lineas.push("  Lecciones:");
    const ordenadas = cuerpo.lecciones.toSorted((a, b) => a.orden - b.orden);
    for (const leccion of ordenadas) {
      const enlazado = indiceContenidos.get(leccion.contenidoId);
      const detalle =
        enlazado === undefined
          ? ""
          : ` — ${enlazado.codigo} (${enlazado.tipo}: ${enlazado.titulo})`;
      const marca = leccion.obligatoria ? "obligatoria" : "opcional";
      lineas.push(`    ${leccion.orden}. ${leccion.titulo} [${marca}]${detalle}`);
    }
  }
  return lineas.join("\n");
};

const renderMaterial = (material: Contenido): string => {
  const cuerpo = material.cuerpo;
  if (
    cuerpo.tipo === "protocolo" ||
    cuerpo.tipo === "caso" ||
    cuerpo.tipo === "tarjeta" ||
    cuerpo.tipo === "curso"
  ) {
    return `- ${material.codigo} · ${material.titulo}`;
  }
  const lineas = [
    `- [${cuerpo.tipo}] ${material.codigo} · ${material.titulo} (tema ${material.clasificacion.tema}, ciclo ${material.clasificacion.ciclo}, formato ${cuerpo.formato})`,
    `  ${citarContenido(material)}`,
    `  Autor/fuente: ${cuerpo.autorFuente}`,
  ];
  if (material.descripcion.trim() !== "") {
    lineas.push(`  Descripción: ${recortar(material.descripcion)}`);
  }
  if (cuerpo.urlExterna !== null) {
    lineas.push(`  Enlace: ${cuerpo.urlExterna}`);
  }
  return lineas.join("\n");
};

const renderProtocoloCompleto = (
  { protocolo, casos }: ProtocoloConCasos,
  tarjetas: ReadonlyArray<Contenido>,
): string => {
  const cuerpo = protocolo.cuerpo;
  const lineas = [`Protocolo ${protocolo.codigo} · ${protocolo.titulo}`, citarContenido(protocolo)];

  if (cuerpo.tipo !== "protocolo") {
    lineas.push("", resumenContenido(protocolo));
    return lineas.join("\n");
  }

  lineas.push(
    `Tipo: ${cuerpo.tipoProtocolo} · Capítulo ${cuerpo.capitulo}, p. ${cuerpo.pagina} · Tema ${protocolo.clasificacion.tema} (ciclo ${protocolo.clasificacion.ciclo})`,
    "",
    `Definición: ${cuerpo.definicion}`,
    "",
    "Qué hacer:",
  );
  cuerpo.queHacer.forEach((paso, indice) => {
    lineas.push(`  ${indice + 1}. ${paso}`);
  });

  if (cuerpo.frasesSugeridas.length > 0) {
    lineas.push("", "Frases sugeridas:");
    for (const frase of cuerpo.frasesSugeridas) {
      lineas.push(`  - ${frase}`);
    }
  }
  if (cuerpo.frasesEvitar.length > 0) {
    lineas.push("", "Frases a evitar:");
    for (const frase of cuerpo.frasesEvitar) {
      lineas.push(`  - ${frase}`);
    }
  }
  if (cuerpo.marcoNormativo.length > 0) {
    lineas.push("", "Marco normativo:");
    for (const norma of cuerpo.marcoNormativo) {
      lineas.push(`  - ${norma.norma}${norma.enlace === null ? "" : ` (${norma.enlace})`}`);
    }
  }
  if (casos.length > 0) {
    lineas.push("", "Casos de práctica publicados:", ...casos.map(renderCaso));
  }
  if (tarjetas.length > 0) {
    lineas.push("", "Tarjetas de Reto Diario relacionadas:", ...tarjetas.map(renderTarjeta));
  }

  return lineas.join("\n");
};

// ---------------------------------------------------------------------------------------------
// Tool parameter schemas
// ---------------------------------------------------------------------------------------------

const TipoBusquedaCatalogo = Schema.Literals([
  "protocolo",
  "principio",
  "manual",
  "tarjeta",
  "curso",
  "caso",
  "material",
]);
type TipoBusquedaCatalogo = typeof TipoBusquedaCatalogo.Type;

const BuscarCatalogoParams = Schema.Struct({
  consulta: Schema.NonEmptyString,
  tipo: Schema.optionalKey(TipoBusquedaCatalogo),
  limite: Schema.optionalKey(
    Schema.Int.pipe(
      Schema.check(Schema.isGreaterThanOrEqualTo(1)),
      Schema.check(Schema.isLessThanOrEqualTo(20)),
    ),
  ),
});
type BuscarCatalogoParams = typeof BuscarCatalogoParams.Type;

const SeccionManualParam = Schema.Literals([
  "principios",
  "competencias",
  "derechos",
  "deberes",
  "atencion_prioritaria",
  "accesibilidad",
  "lenguaje_claro",
  "enfoques",
  "ciclo_servicio",
  "todas",
]);
type SeccionManualParam = typeof SeccionManualParam.Type;

const ConsultarManualParams = Schema.Struct({
  seccion: Schema.optionalKey(SeccionManualParam),
  principio: Schema.optionalKey(Schema.NonEmptyString),
});
type ConsultarManualParams = typeof ConsultarManualParams.Type;

const ListarTarjetasParams = Schema.Struct({
  protocolo: Schema.optionalKey(Schema.NonEmptyString),
  tema: Schema.optionalKey(CodigoTema),
  consulta: Schema.optionalKey(Schema.NonEmptyString),
  limite: Schema.optionalKey(
    Schema.Int.pipe(
      Schema.check(Schema.isGreaterThanOrEqualTo(1)),
      Schema.check(Schema.isLessThanOrEqualTo(24)),
    ),
  ),
});
type ListarTarjetasParams = typeof ListarTarjetasParams.Type;

const ListarMicrocursosParams = Schema.Struct({
  tema: Schema.optionalKey(CodigoTema),
  ciclo: Schema.optionalKey(Ciclo),
  codigo: Schema.optionalKey(Schema.NonEmptyString),
  incluirMateriales: Schema.optionalKey(Schema.Boolean),
});
type ListarMicrocursosParams = typeof ListarMicrocursosParams.Type;

const ListarCasosParams = Schema.Struct({
  protocolo: Schema.optionalKey(Schema.NonEmptyString),
  canal: Schema.optionalKey(Canal),
  dificultad: Schema.optionalKey(Dificultad),
});
type ListarCasosParams = typeof ListarCasosParams.Type;

const ConsultarMatrizParams = Schema.Struct({
  eje: Schema.optionalKey(CodigoEje),
  tema: Schema.optionalKey(CodigoTema),
});
type ConsultarMatrizParams = typeof ConsultarMatrizParams.Type;

// ---------------------------------------------------------------------------------------------
// MCP Tool definitions
// ---------------------------------------------------------------------------------------------

export const BuscarCatalogo = Tool.make("buscar_catalogo", {
  description:
    "Busca en todo el catálogo publicado de Cuidadores de la Confianza y el Manual de Servicio a la Ciudadanía V3: protocolos, principios del servicio, aspectos generales del Manual, tarjetas del Reto Diario, microcursos, materiales didácticos y casos de práctica. Devuelve coincidencias con sección, fuente, versión y fecha. Úsala primero ante dudas sobre cómo atender a la ciudadanía y cita siempre la fuente y la fecha.",
  parameters: BuscarCatalogoParams,
  success: Schema.String,
});

export const ObtenerProtocolo = Tool.make("obtener_protocolo", {
  description:
    "Devuelve un protocolo publicado completo del Manual V3 por su código (por ejemplo P-2.7, C-2, C-3, P-1.3, P-1.9): definición, pasos de qué hacer, frases sugeridas y a evitar, marco normativo, casos de práctica y tarjetas relacionadas, junto con sección, versión y fecha.",
  parameters: Schema.Struct({ codigo: Schema.NonEmptyString }),
  success: Schema.String,
});

export const ConsultarManualV3 = Tool.make("consultar_manual_v3", {
  description:
    "Consulta los capítulos generales del Manual de Servicio a la Ciudadanía V3 (nov. 2025): los 11 principios del servicio, las 6 competencias del servidor, derechos y deberes ciudadanos, atención prioritaria (Ley 1437), accesibilidad, lenguaje claro e incluyente, enfoques de atención y ciclo de servicio. Siempre devuelve sección, fecha y URL oficial.",
  parameters: ConsultarManualParams,
  success: Schema.String,
});

export const ListarTarjetas = Tool.make("listar_tarjetas", {
  description:
    "Lista las tarjetas publicadas del Reto Diario en el catálogo de Cuidadores, con enunciado, opciones, respuesta correcta, explicación, protocolo relacionado, fuente y fecha. Permite filtrar por protocolo, tema o palabra clave.",
  parameters: ListarTarjetasParams,
  success: Schema.String,
});

export const ListarMicrocursos = Tool.make("listar_microcursos", {
  description:
    "Lista los microcursos publicados (y opcionalmente materiales didácticos como videos, documentos o guías) almacenados en el catálogo de Cuidadores, con objetivo de aprendizaje, duración, criterio de finalización, lecciones ordenadas, fuente y fecha.",
  parameters: ListarMicrocursosParams,
  success: Schema.String,
});

export const ListarCasos = Tool.make("listar_casos", {
  description:
    "Lista los casos de práctica publicados del catálogo de Cuidadores, filtrados por protocolo, canal (presencial, telefonico, virtual) o dificultad (tranquilo, predispuesto, exaltado), con situación, acción esperada, errores comunes, fuente y fecha.",
  parameters: ListarCasosParams,
  success: Schema.String,
});

export const ConsultarMatrizFormativa = Tool.make("consultar_matriz_formativa", {
  description:
    "Consulta la matriz formativa 2026 de Cuidadores (ejes temáticos TEC/SOC/EST, temas específicos, subtemas por ciclo 1-3) y las 6 competencias del servidor del Manual V3.",
  parameters: ConsultarMatrizParams,
  success: Schema.String,
});

export const HerramientasCatalogoMcp = Toolkit.make(
  BuscarCatalogo,
  ObtenerProtocolo,
  ConsultarManualV3,
  ListarTarjetas,
  ListarMicrocursos,
  ListarCasos,
  ConsultarMatrizFormativa,
);

// ---------------------------------------------------------------------------------------------
// Tool handlers
// ---------------------------------------------------------------------------------------------

const coincideTipoFiltro = (contenido: Contenido, tipo: TipoBusquedaCatalogo): boolean => {
  if (tipo === "material") {
    return esMaterial(contenido.tipo);
  }
  return contenido.tipo === tipo;
};

const buscarCatalogo = (fuente: ServicioFuenteCatalogoMcp) => (parametros: BuscarCatalogoParams) =>
  Effect.gen(function* () {
    const terminos = terminosDe(parametros.consulta);
    const limite = parametros.limite ?? LIMITE_RESULTADOS;
    const tipo = parametros.tipo;

    const hallazgos: Array<{
      readonly puntaje: number;
      readonly orden: string;
      readonly render: (indice: number) => string;
    }> = [];

    const buscarEnCatalogoDb = tipo !== "principio" && tipo !== "manual";
    if (buscarEnCatalogoDb) {
      const publicados = yield* fuente.listarPublicados({});
      for (const contenido of publicados) {
        if (tipo !== undefined && !coincideTipoFiltro(contenido, tipo)) {
          continue;
        }
        const puntaje = calcularPuntaje(
          `${contenido.codigo} ${contenido.titulo}`,
          textoBuscableContenido(contenido),
          terminos,
        );
        if (puntaje >= 0) {
          hallazgos.push({
            puntaje,
            orden: contenido.codigo,
            render: (indice) => renderResultadoContenido(contenido, indice),
          });
        }
      }
    }

    if (tipo === undefined || tipo === "principio" || tipo === "manual") {
      for (const principio of PRINCIPIOS_SERVICIO) {
        const puntaje = calcularPuntaje(
          `principio ${principio.nombre}`,
          `${principio.aplicacion} ${principio.fuente}`,
          terminos,
        );
        if (puntaje >= 0) {
          hallazgos.push({
            puntaje,
            orden: `0-PRINCIPIO-${principio.id}`,
            render: (indice) => renderResultadoPrincipio(principio, indice),
          });
        }
      }
    }

    if (tipo === undefined || tipo === "manual") {
      for (const seccion of SECCIONES_MANUAL_V3) {
        const puntaje = calcularPuntaje(
          `manual v3 ${seccion.titulo} ${seccion.seccion}`,
          `${seccion.resumen} ${seccion.puntos.join(" ")}`,
          terminos,
        );
        if (puntaje >= 0) {
          hallazgos.push({
            puntaje,
            orden: `1-MANUAL-${seccion.clave}`,
            render: (indice) => renderResultadoSeccion(seccion, indice),
          });
        }
      }
      for (const competencia of COMPETENCIAS_MANUAL) {
        const puntaje = calcularPuntaje(
          `competencia ${competencia.nombre}`,
          `${competencia.descripcion} ${competencia.fuente}`,
          terminos,
        );
        if (puntaje >= 0) {
          hallazgos.push({
            puntaje,
            orden: `2-COMP-${competencia.codigo}`,
            render: (indice) => renderResultadoCompetencia(competencia, indice),
          });
        }
      }
    }

    if (hallazgos.length === 0) {
      return `No encontré nada publicado en el catálogo de Cuidadores ni en el Manual V3 para "${parametros.consulta}". ${SIN_FUENTE}`;
    }

    const ordenados = hallazgos.toSorted((a, b) =>
      b.puntaje !== a.puntaje ? b.puntaje - a.puntaje : a.orden.localeCompare(b.orden),
    );
    const mostrados = ordenados.slice(0, limite);
    const encabezado =
      ordenados.length > mostrados.length
        ? `Encontré ${ordenados.length} resultados publicados (mostrando los primeros ${mostrados.length}):`
        : `Encontré ${mostrados.length} resultado${mostrados.length === 1 ? "" : "s"} publicado${mostrados.length === 1 ? "" : "s"}:`;

    return [encabezado, "", ...mostrados.map((item, idx) => item.render(idx + 1))].join("\n\n");
  }).pipe(disponible);

const obtenerProtocolo =
  (fuente: ServicioFuenteCatalogoMcp) => (parametros: { readonly codigo: string }) => {
    const codigoNormalizado = parametros.codigo.trim().toUpperCase();
    return Effect.gen(function* () {
      const resultado = yield* fuente.obtenerProtocolo(codigoNormalizado);
      const todasTarjetas = yield* fuente.listarPublicados({ tipo: "tarjeta" });
      const relacionadas = todasTarjetas.filter(
        (item) =>
          item.cuerpo.tipo === "tarjeta" &&
          item.cuerpo.protocoloCodigo === resultado.protocolo.codigo,
      );
      return renderProtocoloCompleto(resultado, relacionadas);
    }).pipe(
      Effect.catchTag("ContenidoNoEncontrado", () =>
        Effect.succeed(
          `No hay un protocolo publicado con el código ${codigoNormalizado}. ${SIN_FUENTE}`,
        ),
      ),
      disponible,
    );
  };

const renderPrincipiosLista = (filtroPrincipio: string | undefined): string => {
  const terminos = filtroPrincipio === undefined ? undefined : terminosDe(filtroPrincipio);
  const lista =
    terminos === undefined
      ? PRINCIPIOS_SERVICIO
      : PRINCIPIOS_SERVICIO.filter(
          (item) => calcularPuntaje(item.nombre, `${item.id} ${item.aplicacion}`, terminos) >= 0,
        );

  if (lista.length === 0) {
    const nombres = PRINCIPIOS_SERVICIO.map((p) => p.nombre).join(", ");
    return `No encontré el principio "${filtroPrincipio ?? ""}". Los 11 principios oficiales del Manual V3 (Cap. I §1.2, fecha ${FECHA_MANUAL_V3}) son: ${nombres}.`;
  }

  return [
    `Principios del servicio — Manual de Servicio a la Ciudadanía ${VERSION_MANUAL_V3}, Cap. I §1.2 (fecha: ${FECHA_MANUAL_V3})`,
    `URL oficial: ${URL_MANUAL_V3}`,
    "",
    ...lista.map((p, idx) => `${idx + 1}. ${p.nombre}: ${p.aplicacion}`),
  ].join("\n");
};

const renderCompetenciasManual = (): string =>
  [
    `Competencias del servidor público — Manual de Servicio a la Ciudadanía ${VERSION_MANUAL_V3}, Cap. I §1.3 (fecha: ${FECHA_MANUAL_V3})`,
    `URL oficial: ${URL_MANUAL_V3}`,
    "",
    ...COMPETENCIAS_MANUAL.map(
      (c, idx) => `${idx + 1}. ${c.nombre} (${c.codigo}): ${c.descripcion}`,
    ),
  ].join("\n");

const renderSeccionCompleta = (seccion: SeccionManualV3): string =>
  [
    `${seccion.titulo} — ${seccion.fuente} (fecha: ${seccion.fecha})`,
    `URL oficial: ${URL_MANUAL_V3}`,
    seccion.resumen,
    ...seccion.puntos.map((punto) => `- ${punto}`),
  ].join("\n");

const consultarManualV3 = (parametros: ConsultarManualParams): Effect.Effect<string> =>
  Effect.sync(() => {
    if (parametros.principio !== undefined) {
      return renderPrincipiosLista(parametros.principio);
    }
    const seccion = parametros.seccion ?? "principios";
    if (seccion === "principios") {
      return renderPrincipiosLista(undefined);
    }
    if (seccion === "competencias") {
      return renderCompetenciasManual();
    }
    if (seccion === "todas") {
      return [
        renderPrincipiosLista(undefined),
        renderCompetenciasManual(),
        ...SECCIONES_MANUAL_V3.map(renderSeccionCompleta),
      ].join("\n\n---\n\n");
    }
    const encontrada = SECCIONES_MANUAL_V3.find((item) => item.clave === seccion);
    if (encontrada === undefined) {
      return `Sección del Manual V3 no reconocida. ${SIN_FUENTE}`;
    }
    return renderSeccionCompleta(encontrada);
  });

const listarTarjetas = (fuente: ServicioFuenteCatalogoMcp) => (parametros: ListarTarjetasParams) =>
  Effect.gen(function* () {
    const filtro: FiltroContenidos =
      parametros.tema === undefined
        ? { tipo: "tarjeta" }
        : { tipo: "tarjeta", tema: parametros.tema };
    const todas = yield* fuente.listarPublicados(filtro);
    const codigoProtocolo = parametros.protocolo?.trim().toUpperCase();
    const consulta = parametros.consulta?.trim();
    const terminos = consulta === undefined || consulta === "" ? undefined : terminosDe(consulta);

    const filtradas = todas.filter((item) => {
      if (item.cuerpo.tipo !== "tarjeta") {
        return false;
      }
      if (codigoProtocolo !== undefined && item.cuerpo.protocoloCodigo !== codigoProtocolo) {
        return false;
      }
      if (terminos !== undefined) {
        return (
          calcularPuntaje(
            `${item.codigo} ${item.titulo}`,
            textoBuscableContenido(item),
            terminos,
          ) >= 0
        );
      }
      return true;
    });

    if (filtradas.length === 0) {
      return `No hay tarjetas publicadas del Reto Diario con esos filtros. ${SIN_FUENTE}`;
    }

    const limite = parametros.limite ?? 10;
    const mostradas = filtradas.slice(0, limite);
    const encabezado =
      filtradas.length > mostradas.length
        ? `${filtradas.length} tarjetas publicadas (mostrando ${mostradas.length}):`
        : `${mostradas.length} tarjeta${mostradas.length === 1 ? "" : "s"} publicada${mostradas.length === 1 ? "" : "s"}:`;

    return [encabezado, "", ...mostradas.map(renderTarjeta)].join("\n\n");
  }).pipe(disponible);

const listarMicrocursos =
  (fuente: ServicioFuenteCatalogoMcp) => (parametros: ListarMicrocursosParams) =>
    Effect.gen(function* () {
      const publicados = yield* fuente.listarPublicados({});
      const indiceContenidos = new Map<string, Contenido>(
        publicados.map((item) => [item.id, item]),
      );
      const codigoBuscado = parametros.codigo?.trim().toUpperCase();

      const coincideFiltro = (item: Contenido): boolean => {
        if (parametros.tema !== undefined && item.clasificacion.tema !== parametros.tema) {
          return false;
        }
        if (parametros.ciclo !== undefined && item.clasificacion.ciclo !== parametros.ciclo) {
          return false;
        }
        if (codigoBuscado !== undefined && item.codigo.toUpperCase() !== codigoBuscado) {
          return false;
        }
        return true;
      };

      const cursos = publicados.filter((item) => item.tipo === "curso" && coincideFiltro(item));
      const incluirMateriales = parametros.incluirMateriales === true;
      const materiales = incluirMateriales
        ? publicados.filter((item) => esMaterial(item.tipo) && coincideFiltro(item))
        : [];

      const bloques: Array<string> = [];
      if (cursos.length > 0) {
        bloques.push(
          `${cursos.length} microcurso${cursos.length === 1 ? "" : "s"} publicado${cursos.length === 1 ? "" : "s"}:`,
          ...cursos.map((curso) => renderMicrocurso(curso, indiceContenidos)),
        );
      } else {
        bloques.push(
          "No hay microcursos publicados que coincidan con esos filtros en este momento en el catálogo.",
        );
      }

      if (incluirMateriales) {
        if (materiales.length > 0) {
          bloques.push(
            `${materiales.length} material${materiales.length === 1 ? "" : "es"} didáctico${materiales.length === 1 ? "" : "s"} publicado${materiales.length === 1 ? "" : "s"}:`,
            ...materiales.map(renderMaterial),
          );
        } else {
          bloques.push("No hay materiales didácticos publicados con esos filtros.");
        }
      }

      if (cursos.length === 0 && materiales.length === 0) {
        bloques.push(SIN_FUENTE);
      }

      return bloques.join("\n\n");
    }).pipe(disponible);

type FiltroCasosMutable = { -readonly [Clave in keyof FiltroCasos]: FiltroCasos[Clave] };

const filtroCasosDe = (parametros: ListarCasosParams): FiltroCasos => {
  const filtro: FiltroCasosMutable = {};
  if (parametros.protocolo !== undefined) {
    filtro.protocolo = parametros.protocolo.trim().toUpperCase();
  }
  if (parametros.canal !== undefined) {
    filtro.canal = parametros.canal;
  }
  if (parametros.dificultad !== undefined) {
    filtro.dificultad = parametros.dificultad;
  }
  return filtro;
};

const listarCasos = (fuente: ServicioFuenteCatalogoMcp) => (parametros: ListarCasosParams) =>
  Effect.gen(function* () {
    const casos = yield* fuente.listarCasos(filtroCasosDe(parametros));
    if (casos.length === 0) {
      return `No hay casos de práctica publicados con esos filtros. ${SIN_FUENTE}`;
    }
    return [
      `${casos.length} caso${casos.length === 1 ? "" : "s"} de práctica publicado${casos.length === 1 ? "" : "s"}:`,
      "",
      ...casos.map(renderCaso),
    ].join("\n\n");
  }).pipe(disponible);

const consultarMatrizFormativa =
  (fuente: ServicioFuenteCatalogoMcp) => (parametros: ConsultarMatrizParams) =>
    Effect.gen(function* () {
      const arbol = yield* fuente.listarArbol;
      const competencias = yield* fuente.listarCompetencias;

      const ejesFiltrados =
        parametros.eje === undefined ? arbol : arbol.filter((eje) => eje.codigo === parametros.eje);

      const lineas: Array<string> = [
        `Matriz formativa 2026 de Cuidadores de la Confianza (Fuente: Matriz de Ejes Temáticos 2026 DDCS y Manual V3 Cap. I §1.3 · fecha: 2026-01)`,
        "",
      ];

      let temasEncontrados = 0;
      for (const eje of ejesFiltrados) {
        const temas =
          parametros.tema === undefined
            ? eje.temas
            : eje.temas.filter((t) => t.codigo === parametros.tema);
        if (temas.length === 0) {
          continue;
        }
        lineas.push(`Eje ${eje.codigo} — ${eje.nombre}:`);
        for (const tema of temas) {
          temasEncontrados += 1;
          lineas.push(`  • ${tema.codigo}: ${tema.nombre} (${tema.anioMatriz})`);
          for (const sub of tema.subtemas) {
            lineas.push(`      - Ciclo ${sub.ciclo}: ${sub.nombre}`);
          }
        }
      }

      if (temasEncontrados === 0) {
        return `No hay temas en la matriz con esos filtros. ${SIN_FUENTE}`;
      }

      lineas.push(
        "",
        "Competencias del servidor (Manual V3, Cap. I §1.3):",
        ...competencias.map((c) => `  - ${c.nombre} (${c.codigo})`),
      );

      return lineas.join("\n");
    }).pipe(disponible);

const manejadoresCatalogoMcp = Effect.gen(function* () {
  const fuente = yield* FuenteCatalogoMcp;
  return {
    buscar_catalogo: buscarCatalogo(fuente),
    obtener_protocolo: obtenerProtocolo(fuente),
    consultar_manual_v3: consultarManualV3,
    listar_tarjetas: listarTarjetas(fuente),
    listar_microcursos: listarMicrocursos(fuente),
    listar_casos: listarCasos(fuente),
    consultar_matriz_formativa: consultarMatrizFormativa(fuente),
  };
});

// ---------------------------------------------------------------------------------------------
// Auth middleware + static Worker-safe provider
// ---------------------------------------------------------------------------------------------

class CatalogoMcpNoAutorizado extends Schema.Error<CatalogoMcpNoAutorizado>(
  "CatalogoMcpNoAutorizado",
)({
  ...McpSchema.McpErrorBase.fields,
  _tag: Schema.tag("CatalogoMcpNoAutorizado"),
  code: Schema.tag(-32001),
}) {}

const autorizacion = (token: string | undefined) =>
  McpServer.middleware((efecto, { headers }) =>
    token === undefined || headers["authorization"] === `Bearer ${token}`
      ? efecto
      : Effect.fail(
          new CatalogoMcpNoAutorizado({
            message: "Falta el token de autorización del catálogo MCP o no coincide.",
          }),
        ),
  );

const tokenDelEntorno = (): string | undefined => {
  const token = process.env["CATALOGO_MCP_TOKEN"]?.trim();
  return token === undefined || token === "" ? undefined : token;
};

/**
 * Worker-safe `FuenteCatalogoMcp` backed by the reviewed repository seed (`packages/catalogo/semilla`)
 * and 2026 matrix. Used in Cloudflare Workers where PostgreSQL is unreachable; Bun servers use
 * `FuenteCatalogoPostgresLive` from `catalogo-mcp-postgres.ts` instead.
 */
export const FuenteCatalogoSemillaLive: Layer.Layer<FuenteCatalogoMcp> = Layer.effect(
  FuenteCatalogoMcp,
  Effect.map(cargarSemillaPublicada, (publicados) => {
    const ejePorTema = new Map(
      ARBOL_MATRIZ_2026.flatMap((eje) =>
        eje.temas.map((tema) => [tema.codigo, eje.codigo] as const),
      ),
    );

    const filtrarContenidos = (filtro: FiltroContenidos): ReadonlyArray<Contenido> =>
      publicados
        .filter((item) => {
          if (filtro.tipo !== undefined && item.tipo !== filtro.tipo) {
            return false;
          }
          if (filtro.eje !== undefined && ejePorTema.get(item.clasificacion.tema) !== filtro.eje) {
            return false;
          }
          if (filtro.tema !== undefined) {
            const coincideTema =
              filtro.incluirRelacionados === true
                ? item.clasificacion.tema === filtro.tema ||
                  item.clasificacion.temasRelacionados.includes(filtro.tema)
                : item.clasificacion.tema === filtro.tema;
            if (!coincideTema) {
              return false;
            }
          }
          if (filtro.subtemaId !== undefined && item.clasificacion.subtemaId !== filtro.subtemaId) {
            return false;
          }
          if (filtro.ciclo !== undefined && item.clasificacion.ciclo !== filtro.ciclo) {
            return false;
          }
          if (
            filtro.modalidad !== undefined &&
            !item.clasificacion.modalidades.includes(filtro.modalidad)
          ) {
            return false;
          }
          if (filtro.canal !== undefined && !item.clasificacion.canales.includes(filtro.canal)) {
            return false;
          }
          if (
            filtro.competencia !== undefined &&
            !item.clasificacion.competencias.some((c) => c.competencia === filtro.competencia)
          ) {
            return false;
          }
          return true;
        })
        .toSorted((a, b) =>
          a.clasificacion.tema !== b.clasificacion.tema
            ? a.clasificacion.tema.localeCompare(b.clasificacion.tema)
            : a.clasificacion.ciclo !== b.clasificacion.ciclo
              ? a.clasificacion.ciclo - b.clasificacion.ciclo
              : a.codigo.localeCompare(b.codigo),
        );

    const listarCasosFn = (filtro: FiltroCasos): ReadonlyArray<Contenido> =>
      publicados
        .filter((item) => {
          if (item.cuerpo.tipo !== "caso") {
            return false;
          }
          if (filtro.protocolo !== undefined && item.cuerpo.protocoloCodigo !== filtro.protocolo) {
            return false;
          }
          if (filtro.canal !== undefined && item.cuerpo.canal !== filtro.canal) {
            return false;
          }
          if (filtro.dificultad !== undefined && item.cuerpo.dificultad !== filtro.dificultad) {
            return false;
          }
          return true;
        })
        .toSorted((a, b) => a.codigo.localeCompare(b.codigo));

    return {
      listarPublicados: (filtro) => Effect.succeed(filtrarContenidos(filtro)),
      obtenerProtocolo: (codigo) => {
        const protocolo = publicados.find(
          (item) => item.tipo === "protocolo" && item.codigo === codigo,
        );
        if (protocolo === undefined) {
          return Effect.fail(new ContenidoNoEncontrado({ id: codigo }));
        }
        return Effect.succeed(
          new ProtocoloConCasos({
            protocolo,
            casos: listarCasosFn({ protocolo: protocolo.codigo }),
          }),
        );
      },
      listarCasos: (filtro) => Effect.succeed(listarCasosFn(filtro)),
      listarArbol: Effect.succeed(ARBOL_MATRIZ_2026),
      listarCompetencias: Effect.succeed(COMPETENCIAS),
    };
  }),
);

// ---------------------------------------------------------------------------------------------
// Server layers (Bun long-lived HTTP & Cloudflare Workers request-scoped HTTP)
// ---------------------------------------------------------------------------------------------

export interface OpcionesCatalogoMcp {
  readonly token?: string | undefined;
  readonly path?: HttpRouter.PathInput | undefined;
}

const INSTRUCCIONES_MCP =
  "Catálogo publicado de Cuidadores de la Confianza y Manual de Servicio a la Ciudadanía V3 de Bogotá (nov. 2025): protocolos de atención por canal/población/situación, 11 principios del servicio, 6 competencias, tarjetas del Reto Diario, microcursos, materiales didácticos, casos de práctica y matriz formativa 2026. Consulta estas herramientas antes de responder dudas de atención ciudadana y cita siempre la sección, la fuente y la fecha; si no hay fuente publicada, dilo y no inventes procedimientos.";

/** Registers the 7 read-only catalog MCP tools; requires `FuenteCatalogoMcp`. */
export const registrosCatalogoMcp = (opciones: OpcionesCatalogoMcp = {}) =>
  McpServer.toolkit(HerramientasCatalogoMcp).pipe(
    Layer.provide(HerramientasCatalogoMcp.toLayer(manejadoresCatalogoMcp)),
    Layer.provide(autorizacion(opciones.token).layer),
  );

/**
 * Long-lived Streamable HTTP MCP endpoint (defaults to `/mcp`; also mounted at `/api/mcp` for
 * external access via Azure Static Web Apps Linked Backend). Supports both sessionless
 * (`2026-07-28`, used by `@govtech/asistente`) and stateful (`2025-11-25`, used by standard MCP
 * clients like Claude Desktop, Cursor, or MCP Inspector).
 */
export const capaCatalogoMcp = (opciones: OpcionesCatalogoMcp = {}) =>
  McpServer.layerHttp({
    name: "govtech-cuidadores-catalogo",
    version: "1.0.0",
    instructions: INSTRUCCIONES_MCP,
    path: opciones.path ?? "/mcp",
    protocols: [
      McpProtocol.v2026_07_28,
      McpProtocol.v2025_11_25,
      McpProtocol.v2025_06_18,
      McpProtocol.v2025_03_26,
    ],
    registrations: registrosCatalogoMcp({ token: opciones.token ?? tokenDelEntorno() }),
  });

/**
 * Serverless request-scoped Streamable HTTP MCP endpoint at `/mcp` for Cloudflare Workers.
 * Runs each POST within the request scope with no background fibers (`2026-07-28`).
 */
export const capaCatalogoMcpWorker = (opciones: OpcionesCatalogoMcp = {}) =>
  McpServer.layerHttpRequestScoped({
    name: "govtech-cuidadores-catalogo",
    version: "1.0.0",
    instructions: INSTRUCCIONES_MCP,
    path: "/mcp",
    protocols: [McpProtocol.v2026_07_28],
    registrations: registrosCatalogoMcp({ token: opciones.token ?? tokenDelEntorno() }),
  });

/** Shared CORS middleware for standalone and Worker Streamable HTTP MCP endpoints. */
export const corsCatalogoMcp = HttpMiddleware.cors({
  allowedMethods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "content-type",
    "authorization",
    "mcp-session-id",
    "mcp-protocol-version",
    "mcp-method",
    "mcp-name",
  ],
});

/** Standalone Cloudflare Worker fetch effect serving `/mcp` from the bundled published seed. */
export const createCatalogoMcpWorkerFetch = (opciones: OpcionesCatalogoMcp = {}) =>
  Effect.map(
    HttpRouter.toHttpEffect(
      capaCatalogoMcpWorker(opciones).pipe(Layer.provide(FuenteCatalogoSemillaLive), Layer.orDie),
    ),
    corsCatalogoMcp,
  );
