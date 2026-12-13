import {
  Contenido,
  DatosSesion,
  MIME_POR_FORMATO,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { AlmacenArchivos } from "./almacen.ts";
import { ContenidoRepo } from "./contenido-repo.ts";
import { generarPdfDemo, generarPptxDemo } from "./documentos.ts";
import { LiderServicio } from "./lider.ts";
import { SesionesServicio } from "./sesiones.ts";

/** Content the EHS team enables for leaders in the demo, by code. */
const HABILITADOS = [
  "C-2",
  "C-3",
  "P-1.3",
  "P-1.9",
  "P-2.7",
  "CASO-1.9",
  "DOC-0001",
  "PRE-0001",
  "T-0001",
  "T-0002",
  "T-0009",
  "T-0013",
  "T-0014",
  "T-0019",
];

const AUTOR_DEMO = "c0de0000-0000-4000-8000-00000000a001";
const REVISOR_DEMO = "c0de0000-0000-4000-8000-00000000a002";

const EQUIPO = new UsuarioCatalogo({
  id: REVISOR_DEMO,
  roles: ["autor", "revisor"],
});

const enDias = (dias: number, hora: number) => {
  const fecha = new Date(Date.now() + dias * 86_400_000);
  fecha.setUTCHours(hora + 5, 0, 0, 0);
  return fecha.toISOString();
};

const decodificarContenido = Schema.decodeUnknownSync(Contenido);

const documentoDemo = () =>
  decodificarContenido({
    id: "d0c00000-0000-4000-8000-000000000001",
    codigo: "DOC-0001",
    version: 1,
    estado: "publicado",
    titulo: "Guía práctica de atención respetuosa y lenguaje claro (datos de demostración)",
    descripcion:
      "Documento PDF base con recomendaciones de trato digno, escucha activa y explicación clara de requisitos. Datos de demostración.",
    fuenteRef: "Manual V3, Cap. II y III §1.9",
    duracionMin: 10,
    horasEquivalentes: null,
    autorId: AUTOR_DEMO,
    revisorId: REVISOR_DEMO,
    revisarAntesDe: null,
    fuenteExterna: "RUTA",
    idExterno: null,
    actualizadoEn: "2026-12-13T12:00:00.000Z",
    clasificacion: {
      tema: "TEC-PRO",
      subtemaId: null,
      ciclo: 1,
      temasRelacionados: ["SOC-SER"],
      competencias: [{ competencia: "orientacion_ciudadania", peso: 1 }],
      modalidades: ["virtual_asincronica", "presencial", "virtual_sincronica"],
      poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
      canales: ["presencial", "telefonico", "virtual"],
      roles: [],
    },
    cuerpo: {
      tipo: "documento",
      formato: "pdf",
      proveedorVideo: null,
      urlExterna: null,
      autorFuente: "Alcaldía Mayor de Bogotá (datos de demostración)",
      permiteDescarga: true,
      transcripcion: null,
      textoAlternativo: null,
      personasIdentificables: false,
    },
  });

const presentacionDemo = () =>
  decodificarContenido({
    id: "d0c00000-0000-4000-8000-000000000002",
    codigo: "PRE-0001",
    version: 1,
    estado: "publicado",
    titulo: "Presentación base: explicar bien un «no» en ventanilla (datos de demostración)",
    descripcion:
      "Presentación PPTX para talleres con pasos claros para explicar negativas, mantener la calma y orientar alternativas verificadas. Datos de demostración.",
    fuenteRef: "Manual V3, Cap. III §2.7",
    duracionMin: 15,
    horasEquivalentes: null,
    autorId: AUTOR_DEMO,
    revisorId: REVISOR_DEMO,
    revisarAntesDe: null,
    fuenteExterna: "RUTA",
    idExterno: null,
    actualizadoEn: "2026-12-13T12:00:00.000Z",
    clasificacion: {
      tema: "TEC-PRO",
      subtemaId: null,
      ciclo: 2,
      temasRelacionados: ["SOC-SER"],
      competencias: [
        { competencia: "empatia", peso: 0.5 },
        { competencia: "resolucion_conflictos", peso: 0.5 },
      ],
      modalidades: ["presencial", "virtual_sincronica", "virtual_asincronica"],
      poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
      canales: ["presencial", "telefonico"],
      roles: [],
    },
    cuerpo: {
      tipo: "presentacion",
      formato: "pptx",
      proveedorVideo: null,
      urlExterna: null,
      autorFuente: "Alcaldía Mayor de Bogotá (datos de demostración)",
      permiteDescarga: true,
      transcripcion: null,
      textoAlternativo: null,
      personasIdentificables: false,
    },
  });

/** Seeds two real PDF/PPTX demo materials ("datos de demostración") so leaders can personalize them. */
const sembrarMaterialesDemo = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const almacen = yield* AlmacenArchivos;
  const existentes = yield* sql<{ readonly codigo: string }>`
    SELECT codigo FROM catalogo.contenido WHERE codigo IN ('DOC-0001', 'PRE-0001')`;
  const codigos = new Set(existentes.map((fila) => fila.codigo));

  if (!codigos.has("DOC-0001")) {
    const doc = documentoDemo();
    yield* repo.insertar(doc);
    const pdf = yield* generarPdfDemo(
      doc.titulo,
      [
        "1. Saluda por el nombre cuando sea posible, mantén contacto visual y confirma que estás escuchando sin interrumpir.",
        "2. Explica los requisitos en lenguaje claro: evita siglas internas o citas legales sin explicar qué significan en la práctica.",
        "3. Antes de cerrar la atención, verifica que la persona comprendió cuál es el siguiente paso, dónde hacerlo y qué documento llevar.",
      ],
      doc.fuenteRef,
    ).pipe(Effect.orDie);
    const archivoId = "a0c00000-0000-4000-8000-000000000001";
    const ruta = `material/${doc.id}/${archivoId}/guia-atencion-respetuosa.pdf`;
    yield* almacen.guardar(ruta, pdf.bytes, MIME_POR_FORMATO.pdf);
    yield* sql`
      INSERT INTO catalogo.archivo (
        id, contenido_id, rol, blob_path, mime, tamano_bytes, paginas, estado
      ) VALUES (
        ${archivoId}, ${doc.id}, 'original', ${ruta}, ${MIME_POR_FORMATO.pdf},
        ${pdf.bytes.length}, ${pdf.paginas}, 'listo'
      )
      ON CONFLICT (id) DO NOTHING`;
  }

  if (!codigos.has("PRE-0001")) {
    const pre = presentacionDemo();
    yield* repo.insertar(pre);
    const pptx = yield* generarPptxDemo(
      pre.titulo,
      [
        {
          titulo: "Por qué cuesta decir que no en el servicio público",
          puntos: [
            "La molestia ciudadana suele venir de la incertidumbre y la falta de explicación, no solo de la respuesta.",
            "Una negativa clara y respetuosa protege la confianza institucional.",
          ],
        },
        {
          titulo: "Cuatro pasos para explicar bien un «no»",
          puntos: [
            "Escucha completa y reconocimiento de la situación sin culpar a la persona.",
            "Explicación directa de la razón oficial en lenguaje sencillo.",
            "Indicación verificada de la alternativa, subsanación o canal siguiente.",
          ],
        },
      ],
      pre.fuenteRef,
    ).pipe(Effect.orDie);
    const archivoId = "a0c00000-0000-4000-8000-000000000002";
    const ruta = `material/${pre.id}/${archivoId}/presentacion-el-no-bien-explicado.pptx`;
    yield* almacen.guardar(ruta, pptx.bytes, MIME_POR_FORMATO.pptx);
    yield* sql`
      INSERT INTO catalogo.archivo (
        id, contenido_id, rol, blob_path, mime, tamano_bytes, paginas, estado
      ) VALUES (
        ${archivoId}, ${pre.id}, 'original', ${ruta}, ${MIME_POR_FORMATO.pptx},
        ${pptx.bytes.length}, ${pptx.paginas}, 'listo'
      )
      ON CONFLICT (id) DO NOTHING`;
  }
});

/**
 * Demo data for entity leaders ("datos de demostración"): the leader and the servers in the
 * Secretaría General, content enabled for leaders (including demo PDF and PPTX materials), and one
 * in-person session of the leader waiting for approval. Does nothing if any entity already has
 * members. `conPendiente: false` skips that session, for a shared database where older versions of
 * the app cannot read a pending session.
 */
export const sembrarLideresDemo = (
  liderId: string,
  servidores: ReadonlyArray<string>,
  conPendiente = true,
) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const lider = yield* LiderServicio;
    const sesiones = yield* SesionesServicio;
    const yaHay = yield* sql`SELECT 1 FROM catalogo.miembro_entidad LIMIT 1`;
    if (yaHay.length > 0) {
      return false;
    }
    yield* sembrarMaterialesDemo;
    for (const id of [liderId, ...servidores]) {
      yield* lider.asignar(id, "SG");
    }
    const filas = yield* sql<{ readonly id: string; readonly codigo: string }>`
      SELECT id, codigo FROM catalogo.contenido WHERE estado = 'publicado'`;
    const ids = (codigos: ReadonlyArray<string>) =>
      codigos.flatMap((codigo) =>
        filas.filter((fila) => fila.codigo === codigo).map((fila) => fila.id),
      );
    for (const id of ids(HABILITADOS)) {
      yield* lider.habilitar(id, true, EQUIPO);
    }
    if (!conPendiente) {
      return true;
    }
    const comoLider = new UsuarioCatalogo({ id: liderId, roles: ["lider"] });
    yield* sesiones.programar(
      Schema.decodeUnknownSync(DatosSesion)({
        titulo: "Encuentro de equipo: atención a personas mayores",
        descripcion: "Repaso del protocolo y práctica del caso en parejas. Datos de demostración.",
        tema: "TEC-PRO",
        agenda: {
          modalidad: "presencial",
          inicio: enDias(4, 8),
          fin: enDias(4, 10),
          lugar: "Secretaría General, sala de juntas del piso 3",
          cupo: 15,
        },
        contenidoIds: ids(["P-1.9", "CASO-1.9"]),
      }),
      comoLider,
      "SG",
    );
    return true;
  });
