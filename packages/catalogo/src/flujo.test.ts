import {
  BorradorExistente,
  DatosContenido,
  ListaDeChequeoIncompleta,
  NoEsElAutor,
  RevisorEsAutor,
  RolNoAutorizado,
  TransicionNoPermitida,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { FlujoContenido } from "./flujo.ts";
import { ejecutar } from "./prueba-base.ts";

const AUTOR = new UsuarioCatalogo({ id: "a0000000-0000-4000-8000-000000000001", roles: ["autor"] });
const REVISOR = new UsuarioCatalogo({
  id: "a0000000-0000-4000-8000-000000000002",
  roles: ["autor", "revisor"],
});
const OTRO = new UsuarioCatalogo({ id: "a0000000-0000-4000-8000-000000000003", roles: ["autor"] });

const tarjeta = {
  codigo: "T-0900",
  titulo: "Qué decir cuando no hay sistema",
  descripcion: "Datos de demostración",
  clasificacion: {
    tema: "TEC-PRO",
    subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e",
    ciclo: 3,
    temasRelacionados: [],
    competencias: [{ competencia: "comunicacion_efectiva", peso: 1 }],
    modalidades: ["virtual_asincronica"],
    poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
    canales: ["presencial"],
    roles: [],
  },
  cuerpo: {
    tipo: "tarjeta",
    protocoloCodigo: null,
    formato: "vf",
    enunciado: "Si se cae el sistema, se debe suspender la atención sin explicar nada.",
    opciones: [
      { id: "v", texto: "Verdadero" },
      { id: "f", texto: "Falso" },
    ],
    correctas: ["f"],
    explicacion:
      "Falso. Informe la falla temporal y ofrezca esperar, agendar o responder por medios oficiales.",
    mediaUrl: null,
  },
  fuenteRef: "Manual V3, Cap. III §2.2, p. 54",
  duracionMin: 1,
  horasEquivalentes: null,
  revisarAntesDe: null,
};

const decodificarDatos = Schema.decodeUnknownSync(DatosContenido);
const datos = (cambios: Partial<typeof tarjeta> = {}) =>
  Effect.sync(() => decodificarDatos({ ...tarjeta, ...cambios }));

/** The error a flow action failed with, or undefined if it succeeded. */
const errorDe = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
  Effect.match(efecto, { onFailure: (error) => error, onSuccess: () => undefined });

const eventos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const filas = yield* sql<{
    readonly tipo: string;
  }>`SELECT tipo FROM catalogo.outbox ORDER BY creado_en`;
  return filas.map((fila) => fila.tipo);
});

describe("FlujoContenido", () => {
  it("takes a draft through review to publication, with history and event", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const repo = yield* ContenidoRepo;
        const borrador = yield* flujo.crear(yield* datos(), AUTOR);
        const enviado = yield* flujo.enviarARevision(borrador.id, AUTOR);
        const publicado = yield* flujo.publicar(borrador.id, REVISOR);
        return {
          borrador,
          enviado,
          publicado,
          historial: yield* flujo.historial(borrador.id),
          visibles: yield* repo.listarPublicados({ tipo: "tarjeta" }),
          eventos: yield* eventos,
        };
      }),
    );

    expect(resultado.borrador.estado).toBe("borrador");
    expect(resultado.borrador.version).toBe(1);
    expect(resultado.borrador.autorId).toBe(AUTOR.id);
    expect(resultado.enviado.estado).toBe("revision");
    expect(resultado.publicado.estado).toBe("publicado");
    expect(resultado.publicado.revisorId).toBe(REVISOR.id);
    expect(resultado.historial.map((item) => item.accion)).toEqual(["enviar_revision", "publicar"]);
    expect(resultado.visibles.map((item) => item.codigo)).toEqual(["T-0900"]);
    expect(resultado.eventos).toEqual(["ContenidoPublicado"]);
  });

  it("does not send to review with the checklist incomplete", async () => {
    const error = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const borrador = yield* flujo.crear(yield* datos({ descripcion: "" }), AUTOR);
        return yield* errorDe(flujo.enviarARevision(borrador.id, AUTOR));
      }),
    );

    expect(error).toBeInstanceOf(ListaDeChequeoIncompleta);
    expect(error instanceof ListaDeChequeoIncompleta && error.faltantes).toEqual([
      "Título y descripción en lenguaje claro",
    ]);
  });

  it("only lets the author edit or send a draft", async () => {
    const { edicion, envio, editado } = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const borrador = yield* flujo.crear(yield* datos(), AUTOR);
        return {
          edicion: yield* errorDe(
            flujo.editar(borrador.id, yield* datos({ titulo: "Otro" }), OTRO),
          ),
          envio: yield* errorDe(flujo.enviarARevision(borrador.id, OTRO)),
          editado: yield* flujo.editar(
            borrador.id,
            yield* datos({ titulo: "Título nuevo", codigo: "T-0999" }),
            AUTOR,
          ),
        };
      }),
    );

    expect(edicion).toBeInstanceOf(NoEsElAutor);
    expect(envio).toBeInstanceOf(NoEsElAutor);
    expect(editado.titulo).toBe("Título nuevo");
    expect(editado.codigo).toBe("T-0900");
  });

  it("does not let an author without the reviewer role, or the author themself, publish", async () => {
    const { sinRol, propio, antesDeRevision } = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const ajeno = yield* flujo.crear(yield* datos(), AUTOR);
        const antesDeRevision = yield* errorDe(flujo.publicar(ajeno.id, REVISOR));
        yield* flujo.enviarARevision(ajeno.id, AUTOR);
        const sinRol = yield* errorDe(flujo.publicar(ajeno.id, AUTOR));
        const delRevisor = yield* flujo.crear(yield* datos({ codigo: "T-0901" }), REVISOR);
        yield* flujo.enviarARevision(delRevisor.id, REVISOR);
        return {
          sinRol,
          propio: yield* errorDe(flujo.publicar(delRevisor.id, REVISOR)),
          antesDeRevision,
        };
      }),
    );

    expect(antesDeRevision).toBeInstanceOf(TransicionNoPermitida);
    expect(sinRol).toBeInstanceOf(RolNoAutorizado);
    expect(propio).toBeInstanceOf(RevisorEsAutor);
  });

  it("sends a draft back with the reviewer's comment", async () => {
    const { devuelto, historial } = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const borrador = yield* flujo.crear(yield* datos(), AUTOR);
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        const devuelto = yield* flujo.devolver(borrador.id, "Cita la página exacta", REVISOR);
        return { devuelto, historial: yield* flujo.historial(borrador.id) };
      }),
    );

    expect(devuelto.estado).toBe("borrador");
    expect(historial.at(-1)?.comentario).toBe("Cita la página exacta");
  });

  it("starts a new version of published content and retires the old one when it is published", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const repo = yield* ContenidoRepo;
        const v1 = yield* flujo.crear(yield* datos(), AUTOR);
        const duplicado = yield* errorDe(flujo.crear(yield* datos(), AUTOR));
        yield* flujo.enviarARevision(v1.id, AUTOR);
        yield* flujo.publicar(v1.id, REVISOR);
        const v2 = yield* flujo.crear(yield* datos({ titulo: "Versión 2" }), AUTOR);
        yield* flujo.enviarARevision(v2.id, AUTOR);
        yield* flujo.publicar(v2.id, REVISOR);
        return { duplicado, v2, anterior: yield* repo.obtener(v1.id) };
      }),
    );

    expect(resultado.duplicado).toBeInstanceOf(BorradorExistente);
    expect(resultado.v2.version).toBe(2);
    expect(resultado.anterior.estado).toBe("retirado");
  });

  it("retires content, emits the event and sends courses that use it back to review", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const repo = yield* ContenidoRepo;
        const leccion = yield* flujo.crear(yield* datos(), AUTOR);
        yield* flujo.enviarARevision(leccion.id, AUTOR);
        yield* flujo.publicar(leccion.id, REVISOR);
        const curso = yield* flujo.crear(
          decodificarDatos({
            ...tarjeta,
            codigo: "CUR-0900",
            titulo: "Microcurso de demostración",
            duracionMin: 10,
            cuerpo: {
              tipo: "curso",
              objetivoAprendizaje: "Saber qué decir cuando falla el sistema",
              criterioFinalizacion: "todas_las_lecciones",
              lecciones: [
                { orden: 1, titulo: "Tarjeta", contenidoId: leccion.id, obligatoria: true },
              ],
              pesoPin: null,
            },
          }),
          AUTOR,
        );
        yield* flujo.enviarARevision(curso.id, AUTOR);
        yield* flujo.publicar(curso.id, REVISOR);
        const retirado = yield* flujo.retirar(leccion.id, "Cambió el procedimiento", REVISOR);
        return { retirado, curso: yield* repo.obtener(curso.id), eventos: yield* eventos };
      }),
    );

    expect(resultado.retirado.estado).toBe("retirado");
    expect(resultado.curso.estado).toBe("revision");
    expect(resultado.eventos).toEqual([
      "ContenidoPublicado",
      "ContenidoPublicado",
      "ContenidoRetirado",
    ]);
  });

  it("asks for a usage permit before teaching material goes to review", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const video = yield* flujo.crear(
          decodificarDatos({
            ...tarjeta,
            codigo: "V-0900",
            titulo: "Video de demostración",
            duracionMin: 4,
            cuerpo: {
              tipo: "video",
              formato: "url",
              proveedorVideo: "youtube",
              urlExterna: "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk",
              autorFuente: "DDCS",
              permiteDescarga: false,
              transcripcion: "Transcripción de demostración.",
              textoAlternativo: null,
              personasIdentificables: false,
            },
          }),
          AUTOR,
        );
        return yield* flujo.listaDeChequeo(video.id);
      }),
    );

    expect(resultado.faltantes).toEqual(["Fuente o autor, y permiso de uso registrado y vigente"]);
  });
});
