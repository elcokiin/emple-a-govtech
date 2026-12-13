import {
  Contenido,
  DatosAdaptacion,
  DatosSesion,
  MIME_POR_FORMATO,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { AdaptacionesServicio, AdaptacionesServicioLive } from "./adaptaciones.ts";
import { AlmacenArchivos, AlmacenMemoria } from "./almacen.ts";
import { BaseDatosLocal } from "./base-datos.ts";
import { ContenidoRepo, ContenidoRepoLive } from "./contenido-repo.ts";
import { AUTOR, REVISOR, protocoloMayores } from "./datos-prueba.ts";
import {
  borradorAdaptacionPorReglas,
  extraerTextoArchivo,
  generarPdfAdaptado,
  generarPdfDemo,
  generarPptxAdaptado,
  generarPptxDemo,
} from "./documentos.ts";
import { LiderServicio, LiderServicioLive } from "./lider.ts";
import { sembrarMaestros } from "./maestros.ts";
import { migrar } from "./migraciones/index.ts";
import { SesionesServicio, SesionesServicioLive } from "./sesiones.ts";

const EQUIPO = new UsuarioCatalogo({ id: REVISOR, roles: ["autor", "revisor"] });
const LIDER = new UsuarioCatalogo({ id: "77777777-7777-4777-8777-777777777701", roles: ["lider"] });

const documentoPdf = Schema.decodeUnknownSync(Contenido)({
  id: "d0c00000-0000-4000-8000-000000000101",
  codigo: "DOC-0101",
  version: 1,
  estado: "publicado",
  titulo: "Guía de lenguaje claro en ventanilla",
  descripcion: "Recomendaciones para explicar trámites sin jerga. Datos de demostración.",
  fuenteRef: "Manual V3, Cap. II §6.4",
  duracionMin: 8,
  horasEquivalentes: null,
  autorId: AUTOR,
  revisorId: REVISOR,
  revisarAntesDe: null,
  fuenteExterna: "RUTA",
  idExterno: null,
  actualizadoEn: "2026-12-13T10:00:00.000Z",
  clasificacion: {
    tema: "TEC-PRO",
    subtemaId: null,
    ciclo: 1,
    temasRelacionados: ["SOC-SER"],
    competencias: [{ competencia: "orientacion_ciudadania", peso: 1 }],
    modalidades: ["virtual_asincronica", "presencial"],
    poblacionObjetivo: "Servidores públicos",
    canales: ["presencial", "virtual"],
    roles: [],
  },
  cuerpo: {
    tipo: "documento",
    formato: "pdf",
    proveedorVideo: null,
    urlExterna: null,
    autorFuente: "Alcaldía de Bogotá (datos de demostración)",
    permiteDescarga: true,
    transcripcion: null,
    textoAlternativo: null,
    personasIdentificables: false,
  },
});

const enDias = (dias: number) =>
  new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);

const capa = () =>
  Layer.mergeAll(
    AdaptacionesServicioLive.pipe(Layer.provide(LiderServicioLive)),
    SesionesServicioLive,
    LiderServicioLive,
  ).pipe(
    Layer.provideMerge(Layer.mergeAll(ContenidoRepoLive, AlmacenMemoria)),
    Layer.provideMerge(BaseDatosLocal()),
  );

describe("documentos y AdaptacionesServicio", () => {
  it("extracts text from PPTX and generates real PDF (with original pages) and PPTX files", async () => {
    const programa = Effect.gen(function* () {
      yield* migrar;
      yield* sembrarMaestros;
      const lider = yield* LiderServicio;
      const entidad = yield* lider.entidad("SDM");

      const pptxOriginal = yield* generarPptxDemo(
        "Presentación oficial",
        [
          {
            titulo: "Escucha activa en ventanilla",
            puntos: ["Confirmar que comprendiste la solicitud antes de responder."],
          },
        ],
        documentoPdf.fuenteRef,
      );
      const extractoPptx = extraerTextoArchivo(pptxOriginal.bytes, MIME_POR_FORMATO.pptx);
      expect(extractoPptx).toContain("Escucha activa en ventanilla");

      const pdfOriginal = yield* generarPdfDemo(
        "Documento oficial de prueba",
        ["Contenido oficial que debe conservarse intacto en el anexo."],
        documentoPdf.fuenteRef,
      );
      const borrador = borradorAdaptacionPorReglas({
        contenido: documentoPdf,
        entidad,
        objetivo: "Explicar acuerdos de pago de comparendos con calma",
        formatoExportacion: "pdf",
        temasPorReforzar: ["TEC-PRO"],
        extractoOriginal: extractoPptx,
      });
      expect(borrador.fuenteOficial).toBe(documentoPdf.fuenteRef);
      expect(borrador.tituloAdaptado).toContain("Movilidad");
      expect(borrador.extractoOriginalUsado).toBe(true);

      const datosPdf = new DatosAdaptacion({
        contenidoId: borrador.contenidoId,
        formatoExportacion: "pdf",
        tituloAdaptado: borrador.tituloAdaptado,
        resumenContextual: borrador.resumenContextual,
        ejemplosEntidad: borrador.ejemplosEntidad,
        notasPracticas: borrador.notasPracticas,
        diapositivas: borrador.diapositivas,
        origen: borrador.origen,
      });
      const pdfAdaptado = yield* generarPdfAdaptado({
        datos: datosPdf,
        fuenteOficial: borrador.fuenteOficial,
        entidad,
        originalPdfBytes: pdfOriginal.bytes,
      });
      // Magic bytes "%PDF" and includes appended original page
      expect(new TextDecoder("latin1").decode(pdfAdaptado.bytes.slice(0, 4))).toBe("%PDF");
      expect(pdfAdaptado.paginas).toBeGreaterThanOrEqual(2);

      const datosPptx = new DatosAdaptacion({
        contenidoId: borrador.contenidoId,
        formatoExportacion: "pptx",
        tituloAdaptado: borrador.tituloAdaptado,
        resumenContextual: borrador.resumenContextual,
        ejemplosEntidad: borrador.ejemplosEntidad,
        notasPracticas: borrador.notasPracticas,
        diapositivas: borrador.diapositivas,
        origen: borrador.origen,
      });
      const pptxAdaptado = yield* generarPptxAdaptado({
        datos: datosPptx,
        fuenteOficial: borrador.fuenteOficial,
        entidad,
      });
      // Valid ZIP/OOXML magic bytes "PK\x03\x04" and contains entity name inside slides
      expect(pptxAdaptado.bytes[0]).toBe(0x50);
      expect(pptxAdaptado.bytes[1]).toBe(0x4b);
      expect(extraerTextoArchivo(pptxAdaptado.bytes, MIME_POR_FORMATO.pptx)).toContain("Movilidad");
    });

    await Effect.runPromise(programa.pipe(Effect.provide(capa())));
  });

  it("persists session adaptations, protects them by entity and rejects non-file content", async () => {
    const programa = Effect.gen(function* () {
      yield* migrar;
      yield* sembrarMaestros;
      const sql = yield* SqlClient.SqlClient;
      const repo = yield* ContenidoRepo;
      const almacen = yield* AlmacenArchivos;
      const lider = yield* LiderServicio;
      const sesiones = yield* SesionesServicio;
      const adaptaciones = yield* AdaptacionesServicio;

      yield* repo.insertar(documentoPdf);
      yield* repo.insertar(protocoloMayores);
      yield* lider.habilitar(documentoPdf.id, true, EQUIPO);
      yield* lider.habilitar(protocoloMayores.id, true, EQUIPO);

      const pdfOriginal = yield* generarPdfDemo(
        documentoPdf.titulo,
        ["Paso oficial 1: escuchar sin interrumpir."],
        documentoPdf.fuenteRef,
      ).pipe(Effect.orDie);
      const rutaOriginal = `material/${documentoPdf.id}/orig/guia.pdf`;
      yield* almacen.guardar(rutaOriginal, pdfOriginal.bytes, MIME_POR_FORMATO.pdf);
      yield* sql`
        INSERT INTO catalogo.archivo (id, contenido_id, rol, blob_path, mime, tamano_bytes, paginas, estado)
        VALUES (${crypto.randomUUID()}, ${documentoPdf.id}, 'original', ${rutaOriginal},
                ${MIME_POR_FORMATO.pdf}, ${pdfOriginal.bytes.length}, ${pdfOriginal.paginas}, 'listo')`;

      // Protocols cannot be personalized as PDF/PPTX files
      const rechazoProtocolo = yield* Effect.exit(
        adaptaciones.contextoParaPersonalizar(protocoloMayores.id, "SDM"),
      );
      expect(Exit.isFailure(rechazoProtocolo)).toBe(true);

      const contexto = yield* adaptaciones.contextoParaPersonalizar(documentoPdf.id, "SDM");
      expect(contexto.entidad.codigo).toBe("SDM");

      const sesion = yield* sesiones.programar(
        Schema.decodeUnknownSync(DatosSesion)({
          titulo: "Curso de lenguaje claro para Movilidad",
          descripcion: "Aplicado a comparendos",
          tema: "TEC-PRO",
          agenda: {
            modalidad: "virtual_asincronica",
            disponibleDesde: enDias(0),
            disponibleHasta: enDias(7),
          },
          contenidoIds: [documentoPdf.id],
        }),
        LIDER,
        "SDM",
      );

      const borrador = borradorAdaptacionPorReglas({
        contenido: contexto.contenido,
        entidad: contexto.entidad,
        objetivo: "Aplicado a comparendos",
        formatoExportacion: "pdf",
        temasPorReforzar: ["TEC-PRO"],
        extractoOriginal: contexto.extractoOriginal,
      });

      const guardada = yield* adaptaciones.guardarParaSesion(
        sesion.id,
        new DatosAdaptacion({
          contenidoId: borrador.contenidoId,
          formatoExportacion: "pdf",
          tituloAdaptado: borrador.tituloAdaptado,
          resumenContextual: borrador.resumenContextual,
          ejemplosEntidad: borrador.ejemplosEntidad,
          notasPracticas: borrador.notasPracticas,
          diapositivas: borrador.diapositivas,
          origen: "reglas",
        }),
        LIDER,
        "SDM",
      );
      expect(guardada.entidad).toBe("SDM");
      expect(guardada.fuenteOficial).toBe(documentoPdf.fuenteRef);

      // Appears in session detail
      const detalle = yield* sesiones.detalle(sesion.id, null);
      expect(detalle.adaptaciones).toHaveLength(1);
      expect(detalle.adaptaciones[0]?.id).toBe(guardada.id);

      // Members of SDM can download; members of SG cannot
      const descarga = yield* adaptaciones.descargar(guardada.id, "SDM", false);
      expect(new TextDecoder("latin1").decode(descarga.bytes.slice(0, 4))).toBe("%PDF");
      const otraEntidad = yield* Effect.exit(adaptaciones.descargar(guardada.id, "SG", false));
      expect(Exit.isFailure(otraEntidad)).toBe(true);
    });

    await Effect.runPromise(programa.pipe(Effect.provide(capa())));
  });
});
