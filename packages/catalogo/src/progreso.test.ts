import {
  AvanceContenido,
  ContenidoNoEncontrado,
  DatosContenido,
  NuevoPermiso,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { FlujoContenido } from "./flujo.ts";
import { PermisosServicio } from "./permisos.ts";
import { ProgresoServicio } from "./progreso.ts";
import { ejecutar } from "./prueba-base.ts";

const AUTOR = new UsuarioCatalogo({ id: "e0000000-0000-4000-8000-000000000001", roles: ["autor"] });
const REVISOR = new UsuarioCatalogo({
  id: "e0000000-0000-4000-8000-000000000002",
  roles: ["autor", "revisor"],
});
const CUIDADORA = "e0000000-0000-4000-8000-0000000000c1";

const clasificacion = {
  tema: "SOC-SER",
  subtemaId: "ffc589ac-ba53-4c31-aae5-09c85fab8a73",
  ciclo: 1,
  temasRelacionados: [],
  competencias: [{ competencia: "empatia", peso: 1 }],
  modalidades: ["virtual_asincronica"],
  poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
  canales: [],
  roles: [],
};

const material = (codigo: string, tipo: "video" | "enlace") =>
  Schema.decodeUnknownSync(DatosContenido)({
    codigo,
    titulo: tipo === "video" ? "Cápsula: escucha activa" : "Ruta de atención psicosocial",
    descripcion: "Datos de demostración",
    clasificacion,
    cuerpo: {
      tipo,
      formato: "url",
      proveedorVideo: tipo === "video" ? "youtube" : null,
      urlExterna:
        tipo === "video"
          ? "https://www.youtube.com/watch?v=aBcDeFgHiJk"
          : "https://bogota.gov.co/servicios/",
      autorFuente: "DDCS",
      permiteDescarga: false,
      transcripcion: tipo === "video" ? "Transcripción de demostración." : null,
      textoAlternativo: null,
      personasIdentificables: false,
    },
    fuenteRef: "DDCS, material de demostración",
    duracionMin: 5,
    horasEquivalentes: 0.1,
    revisarAntesDe: null,
  });

const curso = (codigo: string, lecciones: ReadonlyArray<string>) =>
  Schema.decodeUnknownSync(DatosContenido)({
    codigo,
    titulo: "Atender con calma en 2 lecciones",
    descripcion: "Datos de demostración",
    clasificacion,
    cuerpo: {
      tipo: "curso",
      objetivoAprendizaje: "Escuchar y orientar con calma",
      criterioFinalizacion: "todas_las_lecciones",
      lecciones: lecciones.map((contenidoId, indice) => ({
        orden: indice + 1,
        titulo: `Lección ${indice + 1}`,
        contenidoId,
        obligatoria: true,
      })),
      pesoPin: null,
    },
    fuenteRef: "DDCS, microcurso de demostración",
    duracionMin: 15,
    horasEquivalentes: 0.25,
    revisarAntesDe: null,
  });

/** Creates, permits and publishes a piece of material, as the console would. */
const publicarMaterial = (codigo: string, tipo: "video" | "enlace") =>
  Effect.gen(function* () {
    const flujo = yield* FlujoContenido;
    const permisos = yield* PermisosServicio;
    const borrador = yield* flujo.crear(material(codigo, tipo), AUTOR);
    const evidencia = yield* permisos.subirEvidencia(
      borrador.id,
      { nombre: "terminos.pdf", mime: "application/pdf", contenidoBase64: btoa("%PDF-1.4") },
      AUTOR,
    );
    yield* permisos.registrar(
      borrador.id,
      Schema.decodeUnknownSync(NuevoPermiso)({
        tipo: "plataforma_externa",
        titular: "DDCS",
        otorgadoPor: "DDCS",
        alcance: ["mostrar"],
        licenciaCondiciones: "Términos de la plataforma",
        evidenciaArchivoId: evidencia.id,
        declaracionAceptada: true,
        otorgadoEn: "2026-12-01",
        vigenteHasta: null,
      }),
      AUTOR,
    );
    yield* flujo.enviarARevision(borrador.id, AUTOR);
    return yield* flujo.publicar(borrador.id, REVISOR);
  });

const avance = (contenidoId: string, porcentaje: number, clientId = crypto.randomUUID()) =>
  new AvanceContenido({ clientId, contenidoId, porcentaje, ultimaPosicion: 0, segundosVistos: 60 });

const completados = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const filas = yield* sql<{ readonly n: number }>`
    SELECT count(*)::int AS n FROM catalogo.outbox WHERE tipo = 'ContenidoCompletado'`;
  return filas[0]?.n ?? 0;
});

describe("ProgresoServicio", () => {
  it("completes a video at 80 % and ignores a report sent twice", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const progreso = yield* ProgresoServicio;
        const video = yield* publicarMaterial("V-0200", "video");
        const repetido = avance(video.id, 85);
        const mitad = yield* progreso.registrarAvances(CUIDADORA, [avance(video.id, 50)]);
        const final = yield* progreso.registrarAvances(CUIDADORA, [repetido]);
        const otraVez = yield* progreso.registrarAvances(CUIDADORA, [repetido]);
        return { mitad, final, otraVez, eventos: yield* completados };
      }),
    );

    expect(resultado.mitad.completados).toEqual([]);
    expect(resultado.final.completados).toEqual(["V-0200"]);
    expect(resultado.otraVez).toMatchObject({ aplicados: 0, repetidos: 1, completados: [] });
    expect(resultado.eventos).toBe(1);
  });

  it("completes a course once all its lessons are complete, and shows its progress", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const progreso = yield* ProgresoServicio;
        const video = yield* publicarMaterial("V-0201", "video");
        const enlace = yield* publicarMaterial("E-0201", "enlace");
        const borrador = yield* flujo.crear(curso("CUR-0201", [video.id, enlace.id]), AUTOR);
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        yield* flujo.publicar(borrador.id, REVISOR);
        const primera = yield* progreso.registrarAvances(CUIDADORA, [avance(enlace.id, 0)]);
        const aMitad = yield* progreso.cursoConAvance(borrador.id, CUIDADORA);
        const segunda = yield* progreso.registrarAvances(CUIDADORA, [avance(video.id, 90)]);
        const alFinal = yield* progreso.cursoConAvance(borrador.id, CUIDADORA);
        return { primera, aMitad, segunda, alFinal };
      }),
    );

    expect(resultado.primera.completados).toEqual(["E-0201"]);
    expect(resultado.aMitad.porcentaje).toBe(50);
    expect(resultado.aMitad.completado).toBe(false);
    expect(resultado.segunda.completados).toEqual(["V-0201", "CUR-0201"]);
    expect(resultado.alFinal.porcentaje).toBe(100);
    expect(resultado.alFinal.completado).toBe(true);
  });

  it("does not send a course to review while a lesson is not published", async () => {
    const faltantes = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const sinPublicar = yield* flujo.crear(material("V-0202", "video"), AUTOR);
        const borrador = yield* flujo.crear(curso("CUR-0202", [sinPublicar.id]), AUTOR);
        return (yield* flujo.listaDeChequeo(borrador.id)).faltantes;
      }),
    );

    expect(faltantes).toEqual(["Lecciones que apuntan a contenido publicado"]);
  });

  it("refuses progress on content that is not published", async () => {
    const error = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const progreso = yield* ProgresoServicio;
        const borrador = yield* flujo.crear(material("V-0203", "video"), AUTOR);
        return yield* Effect.flip(progreso.registrarAvances(CUIDADORA, [avance(borrador.id, 90)]));
      }),
    );

    expect(error).toBeInstanceOf(ContenidoNoEncontrado);
  });

  it("reads the PIN rule in force with the suggested weights", async () => {
    const regla = await ejecutar(
      Effect.gen(function* () {
        const progreso = yield* ProgresoServicio;
        return yield* progreso.reglaPinVigente;
      }),
    );

    expect(regla).toMatchObject({
      umbral: 3,
      pesoSesion: 1,
      pesoMicrocurso: 0.5,
      minSesionesReales: 1,
    });
  });
});
