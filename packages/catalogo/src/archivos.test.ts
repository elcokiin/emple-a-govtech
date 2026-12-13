import {
  DatosContenido,
  EvidenciaInvalida,
  MIME_POR_FORMATO,
  NoEsElAutor,
  NuevoPermiso,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { AlmacenArchivos } from "./almacen.ts";
import { ArchivosServicio } from "./archivos.ts";
import { FlujoContenido } from "./flujo.ts";
import { PermisosServicio } from "./permisos.ts";
import { ejecutar } from "./prueba-base.ts";

const AUTOR = new UsuarioCatalogo({ id: "d0000000-0000-4000-8000-000000000001", roles: ["autor"] });
const OTRO = new UsuarioCatalogo({ id: "d0000000-0000-4000-8000-000000000003", roles: ["autor"] });
const REVISOR = new UsuarioCatalogo({
  id: "d0000000-0000-4000-8000-000000000002",
  roles: ["autor", "revisor"],
});

const texto = (contenido: string) => new TextEncoder().encode(contenido);
/** A two-page PDF, as far as the page counter is concerned. */
const PDF = texto(
  "%PDF-1.4\n1 0 obj << /Type /Pages >>\n2 0 obj << /Type /Page >>\n3 0 obj << /Type /Page >>\n",
);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const presentacion = (codigo: string) =>
  Schema.decodeUnknownSync(DatosContenido)({
    codigo,
    titulo: "Presentación del Miércoles de Servicio",
    descripcion: "Datos de demostración",
    clasificacion: {
      tema: "TEC-COM",
      subtemaId: "59467843-6dd0-43ea-8364-70b01455e725",
      ciclo: 2,
      temasRelacionados: [],
      competencias: [{ competencia: "comunicacion_efectiva", peso: 1 }],
      modalidades: ["virtual_asincronica"],
      poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
      canales: [],
      roles: [],
    },
    cuerpo: {
      tipo: "presentacion",
      formato: "pdf",
      proveedorVideo: null,
      urlExterna: null,
      autorFuente: "DDCS",
      permiteDescarga: false,
      transcripcion: null,
      textoAlternativo: null,
      personasIdentificables: false,
    },
    fuenteRef: "DDCS, sesión de demostración",
    duracionMin: 10,
    horasEquivalentes: null,
    revisarAntesDe: null,
  });

const solicitud = (tamanoBytes: number, mime: string = MIME_POR_FORMATO.pdf) => ({
  nombre: "sesión lenguaje claro.pdf",
  mime: Schema.decodeUnknownSync(Schema.Literals(Object.values(MIME_POR_FORMATO)))(mime),
  tamanoBytes,
});

const errorDe = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
  Effect.match(efecto, { onFailure: (error) => error, onSuccess: () => undefined });

describe("ArchivosServicio", () => {
  it("authorizes an upload, processes the file and lets the material be published and read", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const archivos = yield* ArchivosServicio;
        const almacen = yield* AlmacenArchivos;
        const permisos = yield* PermisosServicio;
        const borrador = yield* flujo.crear(presentacion("PR-0100"), AUTOR);
        const antes = yield* flujo.listaDeChequeo(borrador.id);
        const carga = yield* archivos.solicitarCarga(borrador.id, solicitud(PDF.length), AUTOR);
        // The browser uploads with the signed URL; in memory, the test writes the bytes directly.
        yield* almacen.guardar(carga.archivo.blobPath, PDF, MIME_POR_FORMATO.pdf);
        const procesado = yield* archivos.confirmar(carga.archivo.id, AUTOR);
        const evidencia = yield* permisos.subirEvidencia(
          borrador.id,
          { nombre: "propia.pdf", mime: "application/pdf", contenidoBase64: btoa("%PDF-1.4") },
          AUTOR,
        );
        yield* permisos.registrar(
          borrador.id,
          Schema.decodeUnknownSync(NuevoPermiso)({
            tipo: "propio_ddcs",
            titular: "DDCS",
            otorgadoPor: "DDCS",
            alcance: ["mostrar"],
            licenciaCondiciones: "Uso interno del Distrito",
            evidenciaArchivoId: evidencia.id,
            declaracionAceptada: true,
            otorgadoEn: "2026-12-01",
            vigenteHasta: null,
          }),
          AUTOR,
        );
        const despues = yield* flujo.listaDeChequeo(borrador.id);
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        yield* flujo.publicar(borrador.id, REVISOR);
        return { antes, carga, procesado, despues, ver: yield* archivos.paraVer(borrador.id) };
      }),
    );

    expect(resultado.antes.faltantes).toContain("Archivo del material subido y procesado");
    expect(resultado.carga.archivo.estado).toBe("subido");
    expect(resultado.carga.urlCarga).toContain("escritura");
    expect(resultado.procesado.estado).toBe("listo");
    expect(resultado.procesado.paginas).toBe(2);
    expect(resultado.procesado.sha256).toMatch(/^[0-9a-f]{64}$/u);
    expect(resultado.despues.faltantes).toEqual([]);
    expect(resultado.ver.paginas).toBe(2);
    expect(resultado.ver.url).toContain("lectura");
  });

  it("rejects and deletes a file whose content is not the declared type", async () => {
    const { procesado, borrado } = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const archivos = yield* ArchivosServicio;
        const almacen = yield* AlmacenArchivos;
        const borrador = yield* flujo.crear(presentacion("PR-0101"), AUTOR);
        const carga = yield* archivos.solicitarCarga(borrador.id, solicitud(PNG.length), AUTOR);
        yield* almacen.guardar(carga.archivo.blobPath, PNG, MIME_POR_FORMATO.pdf);
        const procesado = yield* archivos.confirmar(carga.archivo.id, AUTOR);
        const borrado = yield* Effect.isFailure(almacen.leer(carga.archivo.blobPath));
        return { procesado, borrado };
      }),
    );

    expect(procesado.estado).toBe("rechazado");
    expect(procesado.motivoRechazo).toBe(
      "El contenido del archivo no corresponde al tipo declarado",
    );
    expect(borrado).toBe(true);
  });

  it("refuses uploads that are too large, of a type the material does not take, or by someone else", async () => {
    const errores = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const archivos = yield* ArchivosServicio;
        const borrador = yield* flujo.crear(presentacion("PR-0102"), AUTOR);
        return {
          grande: yield* errorDe(
            archivos.solicitarCarga(borrador.id, solicitud(51 * 1_048_576), AUTOR),
          ),
          tipo: yield* errorDe(
            archivos.solicitarCarga(borrador.id, solicitud(100, MIME_POR_FORMATO.mp3), AUTOR),
          ),
          ajeno: yield* errorDe(archivos.solicitarCarga(borrador.id, solicitud(100), OTRO)),
        };
      }),
    );

    expect(errores.grande).toBeInstanceOf(EvidenciaInvalida);
    expect(errores.tipo).toBeInstanceOf(EvidenciaInvalida);
    expect(errores.ajeno).toBeInstanceOf(NoEsElAutor);
  });
});
