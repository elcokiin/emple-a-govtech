import {
  BorradorAdaptacion,
  type Contenido,
  type DatosAdaptacion,
  type DiapositivaAdaptada,
  type EjemploEntidad,
  type Entidad,
  type FormatoExportacion,
  MIME_POR_FORMATO,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import { unzipSync } from "fflate";
import { PDFDocument, type PDFFont, type PDFPage, StandardFonts, rgb } from "pdf-lib";
import PptxGenJS from "pptxgenjs";
import { TEMAS } from "./maestros.ts";

const MAX_EXTRACTO = 3_000;
const ANCHO_PAGINA = 612;
const ALTO_PAGINA = 792;
const MARGEN = 48;
const ANCHO_UTIL = ANCHO_PAGINA - MARGEN * 2;

const NOMBRE_CANAL: ReadonlyMap<string, string> = new Map([
  ["presencial", "ventanilla presencial"],
  ["telefonico", "línea telefónica"],
  ["virtual", "canal virtual y chat"],
  ["territorial", "atención territorial"],
]);

const nombreCanal = (canal: string) => NOMBRE_CANAL.get(canal) ?? canal;
const nombreTema = (codigo: string) =>
  TEMAS.find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

/** Decodes basic XML entities from OOXML (`ppt/slides/*.xml`, `word/document.xml`). */
const decodificarXml = (texto: string) =>
  texto
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&#10;", " ")
    .replaceAll("&#13;", " ");

const limpiarEspacios = (texto: string) =>
  texto.replace(/\s+/gu, " ").trim().slice(0, MAX_EXTRACTO);

const extraerEtiquetasXml = (xml: string, etiqueta: string): ReadonlyArray<string> => {
  const expresion = new RegExp(`<${etiqueta}[^>]*>([\\s\\S]*?)</${etiqueta}>`, "gu");
  const partes: Array<string> = [];
  for (const coincidencia of xml.matchAll(expresion)) {
    const contenido = coincidencia[1];
    if (contenido !== undefined) {
      const limpio = decodificarXml(contenido).trim();
      if (limpio !== "") {
        partes.push(limpio);
      }
    }
  }
  return partes;
};

const numeroDeDiapositiva = (ruta: string) => {
  const coincidencia = /slide(\d+)\.xml$/u.exec(ruta);
  return coincidencia?.[1] === undefined ? 0 : Number(coincidencia[1]);
};

const extraerDePptx = (bytes: Uint8Array): string => {
  const archivos = unzipSync(bytes);
  const decodificador = new TextDecoder("utf-8");
  const diapositivas = Object.keys(archivos)
    .filter((ruta) => /^ppt\/slides\/slide\d+\.xml$/u.test(ruta))
    .toSorted((a, b) => numeroDeDiapositiva(a) - numeroDeDiapositiva(b));
  const bloques: Array<string> = [];
  for (const ruta of diapositivas) {
    const entrada = archivos[ruta];
    if (entrada === undefined) {
      continue;
    }
    const lineas = extraerEtiquetasXml(decodificador.decode(entrada), "a:t");
    if (lineas.length > 0) {
      bloques.push(lineas.join(" "));
    }
  }
  return limpiarEspacios(bloques.join("\n"));
};

const extraerDeDocx = (bytes: Uint8Array): string => {
  const archivos = unzipSync(bytes);
  const documento = archivos["word/document.xml"];
  if (documento === undefined) {
    return "";
  }
  const xml = new TextDecoder("utf-8").decode(documento);
  return limpiarEspacios(extraerEtiquetasXml(xml, "w:t").join(" "));
};

const extraerDePdf = (bytes: Uint8Array): string => {
  const textoCrudo = new TextDecoder("latin1").decode(bytes);
  const fragmentos: Array<string> = [];
  for (const coincidencia of textoCrudo.matchAll(/\(([^()\\]{3,200})\)\s*Tj/gu)) {
    const valor = coincidencia[1];
    if (valor !== undefined && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]{3,}/u.test(valor)) {
      fragmentos.push(valor);
    }
  }
  return limpiarEspacios(fragmentos.join(" "));
};

/**
 * Extracts readable text from an uploaded PPTX, DOCX or PDF file so the personalizer can anchor
 * its contextualization in the real document. Never throws: returns empty string when unreadable.
 */
export const extraerTextoArchivo = (bytes: Uint8Array, mime: string): string => {
  try {
    if (mime === MIME_POR_FORMATO.pptx) {
      return extraerDePptx(bytes);
    }
    if (mime === MIME_POR_FORMATO.docx) {
      return extraerDeDocx(bytes);
    }
    if (mime === MIME_POR_FORMATO.pdf) {
      return extraerDePdf(bytes);
    }
    return "";
  } catch {
    return "";
  }
};

export interface EntradaAdaptacion {
  readonly contenido: Contenido;
  readonly entidad: Entidad;
  readonly objetivo: string;
  readonly formatoExportacion: FormatoExportacion;
  readonly temasPorReforzar: ReadonlyArray<string>;
  readonly extractoOriginal: string;
}

const fraseCorta = (texto: string, limite: number) =>
  texto.length <= limite ? texto : `${texto.slice(0, limite - 1).trimEnd()}…`;

/**
 * Deterministic personalization used when Azure Foundry is not configured or does not reply.
 * Anchors every example and note in the entity's profile and preserves the official catalog
 * reference verbatim (rule 3: never invents procedures).
 */
export const borradorAdaptacionPorReglas = (entrada: EntradaAdaptacion): BorradorAdaptacion => {
  const { contenido, entidad, objetivo, formatoExportacion, temasPorReforzar, extractoOriginal } =
    entrada;
  const temaNombre = nombreTema(contenido.clasificacion.tema);
  const canales =
    entidad.canalesPrincipales.length === 0
      ? "los canales de atención de la entidad"
      : entidad.canalesPrincipales.map(nombreCanal).join(", ");
  const tramites =
    entidad.tramitesFrecuentes.length > 0
      ? entidad.tramitesFrecuentes
      : [`trámites y solicitudes frecuentes de ${entidad.nombre}`];
  const objetivoTexto =
    objetivo.trim() === ""
      ? `fortalecer la atención en ${temaNombre.toLowerCase()}`
      : objetivo.trim();
  const extractoUsado = extractoOriginal.trim().length > 0;

  const tituloAdaptado = fraseCorta(`${contenido.titulo} — ${entidad.nombre}`, 180);
  const resumenContextual = fraseCorta(
    `Guía contextualizada para ${entidad.nombre} (${entidad.codigo}) a partir del material oficial «${contenido.titulo}». Conecta las pautas del tema ${temaNombre} con el propósito de la sesión (${objetivoTexto}) en ${canales}. El procedimiento oficial no cambia y sigue regido por ${contenido.fuenteRef}.`,
    1200,
  );

  const ejemplosEntidad: ReadonlyArray<EjemploEntidad> = tramites.slice(0, 3).map((tramite, i) => {
    const canal = entidad.canalesPrincipales[i % Math.max(1, entidad.canalesPrincipales.length)];
    const enCanal = canal === undefined ? "la atención diaria" : nombreCanal(canal);
    return {
      situacion: `Una persona acude a ${entidad.nombre} por ${tramite.toLowerCase()} en ${enCanal} y pide orientación clara sobre qué sigue.`,
      aplicacion: `Aplica los pasos de «${contenido.titulo}»: escucha sin interrumpir, valida la situación y explica con lenguaje claro lo que corresponde según ${contenido.fuenteRef}, sin prometer plazos ni requisitos fuera de la fuente oficial.`,
    };
  });

  const refuerzo =
    temasPorReforzar.length === 0
      ? null
      : `Prioriza en la conversación los temas por reforzar en ${entidad.nombre}: ${temasPorReforzar.map(nombreTema).join(", ")}.`;

  const notasPracticas: ReadonlyArray<string> = [
    `Mantén intacto el procedimiento oficial de ${contenido.fuenteRef}; esta adaptación solo contextualiza ejemplos y conversación.`,
    entidad.poblacionFrecuente === ""
      ? `Adapta el ritmo y la claridad a la ciudadanía que atiende ${entidad.nombre}.`
      : `Ten presente a quién atiendes con más frecuencia: ${entidad.poblacionFrecuente}`,
    `Verifica que en ${canales} la persona se lleve el siguiente paso concreto y verificable.`,
    ...(refuerzo === null ? [] : [refuerzo]),
  ];

  const puntosBase: [string, ...Array<string>] = [
    `Propósito para ${entidad.nombre}: ${objetivoTexto}.`,
    `Tema de la matriz 2026: ${temaNombre} (ciclo ${contenido.clasificacion.ciclo}).`,
    `Canales donde se aplica: ${canales}.`,
  ];

  const extractoPunto = extractoUsado
    ? `Idea base tomada del archivo original: ${fraseCorta(extractoOriginal.trim(), 220)}`
    : `Descripción del material oficial: ${fraseCorta(contenido.descripcion, 220)}`;

  const [primerTramite, ...otrosTramites] = tramites.slice(0, 3);
  const puntosTramites: [string, ...Array<string>] = [
    `Escenario frecuente: ${primerTramite ?? `atención diaria en ${entidad.nombre}`}.`,
    ...otrosTramites.map((tramite) => `Escenario frecuente: ${tramite}.`),
  ];

  const diapositivas: ReadonlyArray<DiapositivaAdaptada> = [
    {
      titulo: `Por qué importa en ${entidad.nombre}`,
      puntos: puntosBase,
    },
    {
      titulo: "Qué dice el material oficial (sin cambios)",
      puntos: [
        extractoPunto,
        `Referencia verificada: ${contenido.fuenteRef}.`,
        "Regla clave: nunca inventar trámites, requisitos ni plazos sin fuente oficial.",
      ],
    },
    {
      titulo: `Cómo se vive en los trámites de ${entidad.codigo}`,
      puntos: puntosTramites,
    },
    {
      titulo: "Acuerdos prácticos para el equipo",
      puntos: [
        notasPracticas[0] ?? "Seguir siempre la fuente oficial.",
        notasPracticas[1] ?? "Usar lenguaje claro y trato respetuoso.",
        notasPracticas[2] ?? "Confirmar el siguiente paso antes de cerrar la atención.",
      ],
    },
  ];

  return new BorradorAdaptacion({
    contenidoId: contenido.id,
    formatoExportacion,
    tituloAdaptado,
    resumenContextual,
    ejemplosEntidad,
    notasPracticas,
    diapositivas,
    fuenteOficial: contenido.fuenteRef,
    origen: "reglas",
    extractoOriginalUsado: extractoUsado,
    proveedorIa: null,
  });
};

// ---------------------------------------------------------------------------------------------
// PDF and PPTX export
// ---------------------------------------------------------------------------------------------

/** Converts `#RRGGBB` to normalized `[r, g, b]` in `0..1`. Falls back to Bogotá red. */
const hexARgb = (hex: string): readonly [number, number, number] => {
  const limpio = hex.replace(/^#/u, "");
  if (!/^[0-9a-fA-F]{6}$/u.test(limpio)) {
    return [0.65, 0.11, 0.14];
  }
  return [
    Number.parseInt(limpio.slice(0, 2), 16) / 255,
    Number.parseInt(limpio.slice(2, 4), 16) / 255,
    Number.parseInt(limpio.slice(4, 6), 16) / 255,
  ];
};

/** Keeps characters safe for PDF standard WinAnsi fonts so Spanish accents render cleanly. */
const textoWinAnsi = (texto: string): string =>
  texto
    .replaceAll("\u2014", " - ")
    .replaceAll("\u2013", "-")
    .replaceAll("\u2026", "...")
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u2022", "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

/** Word-wraps a paragraph to fit `anchoMaximo` using the exact font metrics of `pdf-lib`. */
const partirLineas = (
  texto: string,
  fuente: PDFFont,
  tamano: number,
  anchoMaximo: number,
): ReadonlyArray<string> => {
  const seguro = textoWinAnsi(texto);
  if (seguro === "") {
    return [];
  }
  const palabras = seguro.split(" ");
  const lineas: Array<string> = [];
  let actual = "";
  for (const palabra of palabras) {
    const candidata = actual === "" ? palabra : `${actual} ${palabra}`;
    if (fuente.widthOfTextAtSize(candidata, tamano) <= anchoMaximo) {
      actual = candidata;
    } else {
      if (actual !== "") {
        lineas.push(actual);
      }
      actual = palabra;
    }
  }
  if (actual !== "") {
    lineas.push(actual);
  }
  return lineas;
};

export interface ArchivoGenerado {
  readonly bytes: Uint8Array;
  readonly paginas: number;
}

export interface DatosExportacion {
  readonly datos: DatosAdaptacion;
  readonly fuenteOficial: string;
  readonly entidad: Entidad;
  readonly originalPdfBytes?: Uint8Array | undefined;
}

/**
 * Generates a branded, entity-personalized PDF document. When the original catalog file is also a
 * PDF, appends its untouched official pages right after the entity contextualization annex.
 */
export const generarPdfAdaptado = (
  entrada: DatosExportacion,
): Effect.Effect<ArchivoGenerado, Error> =>
  Effect.tryPromise({
    try: async () => {
      const { datos, fuenteOficial, entidad, originalPdfBytes } = entrada;
      const pdf = await PDFDocument.create();
      pdf.setTitle(textoWinAnsi(datos.tituloAdaptado));
      pdf.setSubject(textoWinAnsi(`Adaptación para ${entidad.nombre}`));
      pdf.setCreator("Entrenador de Cuidadores — Alcaldía de Bogotá");

      const regular = await pdf.embedFont(StandardFonts.Helvetica);
      const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
      const [r, g, b] = hexARgb(entidad.colorPrimario);
      const colorMarca = rgb(r, g, b);
      const colorTexto = rgb(0.12, 0.13, 0.16);
      const colorSuave = rgb(0.36, 0.39, 0.44);
      const colorCaja = rgb(0.96, 0.96, 0.97);
      const colorBorde = rgb(0.84, 0.85, 0.88);

      let paginaActual: PDFPage = pdf.addPage([ANCHO_PAGINA, ALTO_PAGINA]);
      let cursorY = ALTO_PAGINA;

      const dibujarPie = (pagina: PDFPage) => {
        pagina.drawLine({
          start: { x: MARGEN, y: 40 },
          end: { x: ANCHO_PAGINA - MARGEN, y: 40 },
          thickness: 0.75,
          color: colorBorde,
        });
        pagina.drawText(
          textoWinAnsi(`${entidad.codigo} · ${entidad.nombre} | Fuente oficial: ${fuenteOficial}`),
          { x: MARGEN, y: 26, size: 8.5, font: regular, color: colorSuave },
        );
      };

      const nuevaPagina = (tituloEncabezado?: string) => {
        paginaActual = pdf.addPage([ANCHO_PAGINA, ALTO_PAGINA]);
        paginaActual.drawRectangle({
          x: 0,
          y: ALTO_PAGINA - 14,
          width: ANCHO_PAGINA,
          height: 14,
          color: colorMarca,
        });
        dibujarPie(paginaActual);
        cursorY = ALTO_PAGINA - 46;
        if (tituloEncabezado !== undefined) {
          paginaActual.drawText(textoWinAnsi(tituloEncabezado), {
            x: MARGEN,
            y: cursorY,
            size: 11,
            font: negrita,
            color: colorMarca,
          });
          cursorY -= 24;
        }
      };

      const asegurarEspacio = (necesario: number, encabezado?: string) => {
        if (cursorY - necesario < 62) {
          nuevaPagina(encabezado);
        }
      };

      const escribirParrafo = (
        texto: string,
        opciones: {
          readonly fuente?: PDFFont;
          readonly tamano?: number;
          readonly color?: ReturnType<typeof rgb>;
          readonly sangria?: number;
          readonly interlineado?: number;
          readonly margenInferior?: number;
          readonly encabezado?: string;
        } = {},
      ) => {
        const fuente = opciones.fuente ?? regular;
        const tamano = opciones.tamano ?? 10.5;
        const color = opciones.color ?? colorTexto;
        const sangria = opciones.sangria ?? 0;
        const interlineado = opciones.interlineado ?? tamano + 4.5;
        const lineas = partirLineas(texto, fuente, tamano, ANCHO_UTIL - sangria);
        for (const linea of lineas) {
          asegurarEspacio(interlineado, opciones.encabezado);
          paginaActual.drawText(linea, {
            x: MARGEN + sangria,
            y: cursorY,
            size: tamano,
            font: fuente,
            color,
          });
          cursorY -= interlineado;
        }
        cursorY -= opciones.margenInferior ?? 8;
      };

      // Cover banner on page 1
      paginaActual.drawRectangle({
        x: 0,
        y: ALTO_PAGINA - 155,
        width: ANCHO_PAGINA,
        height: 155,
        color: colorMarca,
      });
      paginaActual.drawText(textoWinAnsi(`${entidad.codigo}  |  ${entidad.nombre.toUpperCase()}`), {
        x: MARGEN,
        y: ALTO_PAGINA - 44,
        size: 10,
        font: negrita,
        color: rgb(1, 1, 1),
      });
      const lineasTitulo = partirLineas(datos.tituloAdaptado, negrita, 20, ANCHO_UTIL);
      let yTitulo = ALTO_PAGINA - 76;
      for (const linea of lineasTitulo.slice(0, 3)) {
        paginaActual.drawText(linea, {
          x: MARGEN,
          y: yTitulo,
          size: 20,
          font: negrita,
          color: rgb(1, 1, 1),
        });
        yTitulo -= 25;
      }
      dibujarPie(paginaActual);
      cursorY = ALTO_PAGINA - 184;

      const etiquetaOrigen =
        datos.origen === "ia"
          ? "Adaptación contextualizada asistida por IA (revisada por líder)"
          : "Adaptación contextualizada por reglas de entidad";
      escribirParrafo(etiquetaOrigen, {
        fuente: negrita,
        tamano: 9.5,
        color: colorMarca,
        margenInferior: 12,
      });

      escribirParrafo("Contexto para tu entidad", {
        fuente: negrita,
        tamano: 13,
        color: colorTexto,
        margenInferior: 6,
      });
      escribirParrafo(datos.resumenContextual, { tamano: 10.5, margenInferior: 14 });

      if (entidad.tramitesFrecuentes.length > 0) {
        escribirParrafo("Trámites y frentes de atención relacionados", {
          fuente: negrita,
          tamano: 11.5,
          color: colorTexto,
          margenInferior: 6,
        });
        for (const tramite of entidad.tramitesFrecuentes) {
          escribirParrafo(`- ${tramite}`, { tamano: 10, sangria: 10, margenInferior: 3 });
        }
        cursorY -= 8;
      }

      // Structured sections / slides
      if (datos.diapositivas.length > 0) {
        asegurarEspacio(64, "Guía adaptada para la entidad");
        escribirParrafo("Guía de trabajo para la sesión", {
          fuente: negrita,
          tamano: 13,
          color: colorMarca,
          margenInferior: 8,
        });
        for (const [indice, diapositiva] of datos.diapositivas.entries()) {
          asegurarEspacio(56, "Guía adaptada para la entidad");
          escribirParrafo(`${indice + 1}. ${diapositiva.titulo}`, {
            fuente: negrita,
            tamano: 11.5,
            color: colorTexto,
            margenInferior: 4,
            encabezado: "Guía adaptada para la entidad",
          });
          for (const punto of diapositiva.puntos) {
            escribirParrafo(`- ${punto}`, {
              tamano: 10,
              sangria: 12,
              margenInferior: 3,
              encabezado: "Guía adaptada para la entidad",
            });
          }
          cursorY -= 6;
        }
      }

      // Entity examples
      if (datos.ejemplosEntidad.length > 0) {
        asegurarEspacio(72, "Ejemplos aplicados a la entidad");
        escribirParrafo(`Ejemplos prácticos en ${entidad.nombre}`, {
          fuente: negrita,
          tamano: 13,
          color: colorMarca,
          margenInferior: 10,
        });
        for (const [indice, ejemplo] of datos.ejemplosEntidad.entries()) {
          const lineasSit = partirLineas(
            `Situación ${indice + 1}: ${ejemplo.situacion}`,
            negrita,
            10,
            ANCHO_UTIL - 20,
          );
          const lineasApl = partirLineas(
            `Aplicación: ${ejemplo.aplicacion}`,
            regular,
            10,
            ANCHO_UTIL - 20,
          );
          const altoCaja = (lineasSit.length + lineasApl.length) * 14.5 + 22;
          asegurarEspacio(altoCaja + 10, "Ejemplos aplicados a la entidad");
          paginaActual.drawRectangle({
            x: MARGEN,
            y: cursorY - altoCaja + 12,
            width: ANCHO_UTIL,
            height: altoCaja,
            color: colorCaja,
            borderColor: colorBorde,
            borderWidth: 0.75,
          });
          let yCaja = cursorY - 4;
          for (const linea of lineasSit) {
            paginaActual.drawText(linea, {
              x: MARGEN + 10,
              y: yCaja,
              size: 10,
              font: negrita,
              color: colorTexto,
            });
            yCaja -= 14.5;
          }
          for (const linea of lineasApl) {
            paginaActual.drawText(linea, {
              x: MARGEN + 10,
              y: yCaja,
              size: 10,
              font: regular,
              color: colorSuave,
            });
            yCaja -= 14.5;
          }
          cursorY -= altoCaja + 10;
        }
      }

      // Practical notes
      if (datos.notasPracticas.length > 0) {
        asegurarEspacio(64, "Pautas prácticas");
        escribirParrafo("Pautas prácticas para el equipo", {
          fuente: negrita,
          tamano: 13,
          color: colorMarca,
          margenInferior: 8,
        });
        for (const nota of datos.notasPracticas) {
          escribirParrafo(`- ${nota}`, {
            tamano: 10,
            sangria: 10,
            margenInferior: 4,
            encabezado: "Pautas prácticas",
          });
        }
      }

      // Official source preservation note
      asegurarEspacio(56);
      escribirParrafo(
        `Fuente oficial sin modificaciones: ${fuenteOficial}. Esta guía contextualiza ejemplos para ${entidad.nombre} sin alterar procedimientos, requisitos ni plazos oficiales.`,
        { fuente: negrita, tamano: 9.5, color: colorSuave, margenInferior: 4 },
      );

      // Append original official PDF pages intact when available
      if (originalPdfBytes !== undefined && originalPdfBytes.length > 0) {
        try {
          const original = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true });
          const indices = original.getPageIndices();
          if (indices.length > 0) {
            const copiadas = await pdf.copyPages(original, indices);
            for (const paginaOriginal of copiadas) {
              pdf.addPage(paginaOriginal);
            }
          }
        } catch {
          // Keep the adapted PDF usable even if an external original PDF is malformed.
        }
      }

      const bytes = await pdf.save();
      return { bytes, paginas: pdf.getPageCount() };
    },
    catch: (causa) => new Error(`No se pudo generar el PDF adaptado: ${String(causa)}`),
  });

/** Generates a branded 16:9 PowerPoint presentation tailored to the entity. */
export const generarPptxAdaptado = (
  entrada: DatosExportacion,
): Effect.Effect<ArchivoGenerado, Error> =>
  Effect.tryPromise({
    try: async () => {
      const { datos, fuenteOficial, entidad } = entrada;
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_16x9";
      pptx.author = "Entrenador de Cuidadores";
      pptx.company = entidad.nombre;
      pptx.title = datos.tituloAdaptado;
      pptx.subject = `Material adaptado para ${entidad.nombre}`;

      const colorHex = entidad.colorPrimario.replace(/^#/u, "").toUpperCase();
      let totalDiapositivas = 0;

      const agregarPie = (diapositiva: PptxGenJS.Slide) => {
        diapositiva.addText(`${entidad.codigo} · ${entidad.nombre} | Fuente: ${fuenteOficial}`, {
          x: 0.5,
          y: 5.2,
          w: 9,
          h: 0.3,
          fontSize: 9,
          color: "64748B",
        });
      };

      // Slide 1: Cover
      const portada = pptx.addSlide();
      totalDiapositivas += 1;
      portada.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 10,
        h: 1.55,
        fill: { color: colorHex },
      });
      portada.addText(`${entidad.codigo} · ${entidad.nombre.toUpperCase()}`, {
        x: 0.6,
        y: 0.35,
        w: 8.8,
        h: 0.4,
        fontSize: 13,
        bold: true,
        color: "FFFFFF",
      });
      portada.addText("Material contextualizado para tu entidad", {
        x: 0.6,
        y: 0.85,
        w: 8.8,
        h: 0.4,
        fontSize: 11,
        color: "F1F5F9",
      });
      portada.addText(datos.tituloAdaptado, {
        x: 0.6,
        y: 2.0,
        w: 8.8,
        h: 1.4,
        fontSize: 26,
        bold: true,
        color: "1E293B",
      });
      portada.addText(
        datos.origen === "ia"
          ? "Propuesta contextualizada asistida por IA · Procedimiento oficial sin cambios"
          : "Propuesta contextualizada por reglas · Procedimiento oficial sin cambios",
        {
          x: 0.6,
          y: 3.65,
          w: 8.8,
          h: 0.4,
          fontSize: 12,
          color: colorHex,
          bold: true,
        },
      );
      agregarPie(portada);

      // Slide 2: Entity context
      const contextoSlide = pptx.addSlide();
      totalDiapositivas += 1;
      contextoSlide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 10,
        h: 0.18,
        fill: { color: colorHex },
      });
      contextoSlide.addText(`Contexto en ${entidad.nombre}`, {
        x: 0.6,
        y: 0.4,
        w: 8.8,
        h: 0.6,
        fontSize: 22,
        bold: true,
        color: colorHex,
      });
      contextoSlide.addText(datos.resumenContextual, {
        x: 0.6,
        y: 1.15,
        w: 8.8,
        h: 1.7,
        fontSize: 14,
        color: "1E293B",
        valign: "top",
      });
      if (entidad.tramitesFrecuentes.length > 0) {
        contextoSlide.addText("Trámites frecuentes donde aplica:", {
          x: 0.6,
          y: 3.0,
          w: 8.8,
          h: 0.4,
          fontSize: 13,
          bold: true,
          color: "334155",
        });
        contextoSlide.addText(
          entidad.tramitesFrecuentes.map((tramite) => ({
            text: tramite,
            options: { bullet: true, breakLine: true },
          })),
          {
            x: 0.7,
            y: 3.45,
            w: 8.6,
            h: 1.5,
            fontSize: 12.5,
            color: "334155",
            valign: "top",
          },
        );
      }
      agregarPie(contextoSlide);

      // Content slides
      for (const diapositiva of datos.diapositivas) {
        const slide = pptx.addSlide();
        totalDiapositivas += 1;
        slide.addShape(pptx.ShapeType.rect, {
          x: 0,
          y: 0,
          w: 10,
          h: 0.18,
          fill: { color: colorHex },
        });
        slide.addText(diapositiva.titulo, {
          x: 0.6,
          y: 0.4,
          w: 8.8,
          h: 0.65,
          fontSize: 21,
          bold: true,
          color: colorHex,
        });
        slide.addText(
          diapositiva.puntos.map((punto) => ({
            text: punto,
            options: { bullet: true, breakLine: true },
          })),
          {
            x: 0.7,
            y: 1.25,
            w: 8.6,
            h: 3.7,
            fontSize: 14,
            color: "1E293B",
            valign: "top",
          },
        );
        agregarPie(slide);
      }

      // Examples slide
      if (datos.ejemplosEntidad.length > 0) {
        const ejemplosSlide = pptx.addSlide();
        totalDiapositivas += 1;
        ejemplosSlide.addShape(pptx.ShapeType.rect, {
          x: 0,
          y: 0,
          w: 10,
          h: 0.18,
          fill: { color: colorHex },
        });
        ejemplosSlide.addText(`Ejemplos aplicados en ${entidad.nombre}`, {
          x: 0.6,
          y: 0.4,
          w: 8.8,
          h: 0.6,
          fontSize: 21,
          bold: true,
          color: colorHex,
        });
        let y = 1.15;
        for (const ejemplo of datos.ejemplosEntidad.slice(0, 3)) {
          ejemplosSlide.addShape(pptx.ShapeType.rect, {
            x: 0.6,
            y,
            w: 8.8,
            h: 1.2,
            fill: { color: "F8FAFC" },
            line: { color: "CBD5E1", pt: 1 },
          });
          ejemplosSlide.addText(
            [
              {
                text: `Situación: ${ejemplo.situacion}\n`,
                options: { bold: true, color: "1E293B" },
              },
              { text: `Aplicación: ${ejemplo.aplicacion}`, options: { color: "475569" } },
            ],
            {
              x: 0.75,
              y: y + 0.08,
              w: 8.5,
              h: 1.05,
              fontSize: 11,
              valign: "top",
            },
          );
          y += 1.32;
        }
        agregarPie(ejemplosSlide);
      }

      // Practical notes & official source slide
      const cierre = pptx.addSlide();
      totalDiapositivas += 1;
      cierre.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 10,
        h: 0.18,
        fill: { color: colorHex },
      });
      cierre.addText("Pautas prácticas y fuente oficial", {
        x: 0.6,
        y: 0.4,
        w: 8.8,
        h: 0.6,
        fontSize: 21,
        bold: true,
        color: colorHex,
      });
      if (datos.notasPracticas.length > 0) {
        cierre.addText(
          datos.notasPracticas.map((nota) => ({
            text: nota,
            options: { bullet: true, breakLine: true },
          })),
          {
            x: 0.7,
            y: 1.15,
            w: 8.6,
            h: 2.6,
            fontSize: 13,
            color: "1E293B",
            valign: "top",
          },
        );
      }
      cierre.addShape(pptx.ShapeType.rect, {
        x: 0.6,
        y: 4.0,
        w: 8.8,
        h: 0.95,
        fill: { color: "FEF2F2" },
        line: { color: colorHex, pt: 1 },
      });
      cierre.addText(
        `Fuente oficial sin modificaciones: ${fuenteOficial}. El documento original del catálogo permanece intacto para consulta.`,
        {
          x: 0.75,
          y: 4.12,
          w: 8.5,
          h: 0.7,
          fontSize: 11.5,
          bold: true,
          color: "1E293B",
          valign: "middle",
        },
      );
      agregarPie(cierre);

      const salida = await pptx.write({ outputType: "uint8array" });
      if (salida instanceof Uint8Array) {
        return { bytes: salida, paginas: totalDiapositivas };
      }
      if (salida instanceof ArrayBuffer) {
        return { bytes: new Uint8Array(salida), paginas: totalDiapositivas };
      }
      throw new Error("Formato de salida PPTX no esperado");
    },
    catch: (causa) => new Error(`No se pudo generar la presentación PPTX: ${String(causa)}`),
  });

/** Generates a minimal real demo PDF for seeded catalog documents ("datos de demostración"). */
export const generarPdfDemo = (
  titulo: string,
  parrafos: ReadonlyArray<string>,
  fuenteRef: string,
): Effect.Effect<ArchivoGenerado, Error> =>
  Effect.tryPromise({
    try: async () => {
      const pdf = await PDFDocument.create();
      pdf.setTitle(textoWinAnsi(titulo));
      const regular = await pdf.embedFont(StandardFonts.Helvetica);
      const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
      const pagina = pdf.addPage([ANCHO_PAGINA, ALTO_PAGINA]);
      pagina.drawText(textoWinAnsi(titulo), {
        x: MARGEN,
        y: ALTO_PAGINA - 72,
        size: 16,
        font: negrita,
      });
      let y = ALTO_PAGINA - 110;
      for (const parrafo of parrafos) {
        for (const linea of partirLineas(parrafo, regular, 11, ANCHO_UTIL)) {
          pagina.drawText(linea, { x: MARGEN, y, size: 11, font: regular });
          y -= 16;
        }
        y -= 10;
      }
      pagina.drawText(textoWinAnsi(`Fuente oficial: ${fuenteRef} · Datos de demostración`), {
        x: MARGEN,
        y: 40,
        size: 9,
        font: regular,
      });
      return { bytes: await pdf.save(), paginas: pdf.getPageCount() };
    },
    catch: (causa) => new Error(`No se pudo crear el PDF de demostración: ${String(causa)}`),
  });

/** Generates a minimal real demo PPTX for seeded catalog decks ("datos de demostración"). */
export const generarPptxDemo = (
  titulo: string,
  diapositivas: ReadonlyArray<{ readonly titulo: string; readonly puntos: ReadonlyArray<string> }>,
  fuenteRef: string,
): Effect.Effect<ArchivoGenerado, Error> =>
  Effect.tryPromise({
    try: async () => {
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_16x9";
      pptx.title = titulo;
      for (const item of diapositivas) {
        const slide = pptx.addSlide();
        slide.addText(item.titulo, { x: 0.6, y: 0.5, w: 8.8, h: 0.7, fontSize: 22, bold: true });
        slide.addText(
          item.puntos.map((punto) => ({
            text: punto,
            options: { bullet: true, breakLine: true },
          })),
          { x: 0.7, y: 1.4, w: 8.6, h: 3.4, fontSize: 14 },
        );
        slide.addText(`Fuente oficial: ${fuenteRef} · Datos de demostración`, {
          x: 0.6,
          y: 5.15,
          w: 8.8,
          h: 0.3,
          fontSize: 9,
        });
      }
      const salida = await pptx.write({ outputType: "uint8array" });
      if (salida instanceof Uint8Array) {
        return { bytes: salida, paginas: diapositivas.length };
      }
      if (salida instanceof ArrayBuffer) {
        return { bytes: new Uint8Array(salida), paginas: diapositivas.length };
      }
      throw new Error("Formato de salida PPTX de demostración no esperado");
    },
    catch: (causa) =>
      new Error(`No se pudo crear la presentación de demostración: ${String(causa)}`),
  });
