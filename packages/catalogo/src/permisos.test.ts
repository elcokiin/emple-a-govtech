import {
  DatosContenido,
  EvidenciaInvalida,
  NuevoPermiso,
  PermisoInvalido,
  RolNoAutorizado,
  TITULAR_PROTEGIDO,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { FlujoContenido } from "./flujo.ts";
import { PermisosServicio } from "./permisos.ts";
import { ejecutar } from "./prueba-base.ts";

const AUTOR = new UsuarioCatalogo({ id: "b0000000-0000-4000-8000-000000000001", roles: ["autor"] });
const OTRO = new UsuarioCatalogo({ id: "b0000000-0000-4000-8000-000000000003", roles: ["autor"] });
const REVISOR = new UsuarioCatalogo({
  id: "b0000000-0000-4000-8000-000000000002",
  roles: ["autor", "revisor"],
});

const PDF = btoa("%PDF-1.4 evidencia de demostración");
const PNG = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a));

const video = (codigo: string, personasIdentificables = false) =>
  Schema.decodeUnknownSync(DatosContenido)({
    codigo,
    titulo: "Cápsula: escucha activa",
    descripcion: "Datos de demostración",
    clasificacion: {
      tema: "SOC-SER",
      subtemaId: "ffc589ac-ba53-4c31-aae5-09c85fab8a73",
      ciclo: 1,
      temasRelacionados: [],
      competencias: [{ competencia: "empatia", peso: 1 }],
      modalidades: ["virtual_asincronica"],
      poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
      canales: [],
      roles: [],
    },
    cuerpo: {
      tipo: "video",
      formato: "url",
      proveedorVideo: "youtube",
      urlExterna: "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk",
      autorFuente: "DDCS",
      permiteDescarga: false,
      transcripcion: "Transcripción de demostración.",
      textoAlternativo: null,
      personasIdentificables,
    },
    fuenteRef: "DDCS, cápsula de demostración",
    duracionMin: 4,
    horasEquivalentes: null,
    revisarAntesDe: null,
  });

const permiso = (evidenciaArchivoId: string, cambios: Partial<typeof NuevoPermiso.Encoded> = {}) =>
  Schema.decodeUnknownSync(NuevoPermiso)({
    tipo: "plataforma_externa",
    titular: "DDCS",
    otorgadoPor: "Dirección de Calidad del Servicio",
    alcance: ["mostrar"],
    licenciaCondiciones: "Video público en YouTube, términos de la plataforma",
    evidenciaArchivoId,
    declaracionAceptada: true,
    otorgadoEn: "2026-12-01",
    vigenteHasta: "2027-12-31",
    ...cambios,
  });

const errorDe = <A, E, R>(efecto: Effect.Effect<A, E, R>) =>
  Effect.match(efecto, { onFailure: (error) => error, onSuccess: () => undefined });

/** A video draft by AUTOR with one uploaded PDF evidence. */
const videoConEvidencia = (codigo: string, personas = false) =>
  Effect.gen(function* () {
    const flujo = yield* FlujoContenido;
    const permisos = yield* PermisosServicio;
    const borrador = yield* flujo.crear(video(codigo, personas), AUTOR);
    const evidencia = yield* permisos.subirEvidencia(
      borrador.id,
      { nombre: "autorizacion firmada.pdf", mime: "application/pdf", contenidoBase64: PDF },
      AUTOR,
    );
    return { borrador, evidencia };
  });

describe("PermisosServicio", () => {
  it("lets material reach publication only once it has a current permit", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const permisos = yield* PermisosServicio;
        const { borrador, evidencia } = yield* videoConEvidencia("V-0100");
        const antes = yield* flujo.listaDeChequeo(borrador.id);
        const registrado = yield* permisos.registrar(borrador.id, permiso(evidencia.id), AUTOR);
        const despues = yield* flujo.listaDeChequeo(borrador.id);
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        const publicado = yield* flujo.publicar(borrador.id, REVISOR);
        const descarga = yield* permisos.descargarEvidencia(evidencia.id, REVISOR);
        return { antes, despues, registrado, publicado, descarga, evidencia };
      }),
    );

    expect(resultado.antes.faltantes).toEqual([
      "Fuente o autor, y permiso de uso registrado y vigente",
    ]);
    expect(resultado.despues.faltantes).toEqual([]);
    expect(resultado.registrado.estado).toBe("vigente");
    expect(resultado.registrado.permiso.registradoPor).toBe(AUTOR.id);
    expect(resultado.publicado.estado).toBe("publicado");
    expect(resultado.evidencia.sha256).toMatch(/^[0-9a-f]{64}$/u);
    expect(resultado.descarga.nombre).toBe("autorizacion_firmada.pdf");
    expect(atob(resultado.descarga.contenidoBase64)).toContain("%PDF");
  });

  it("rejects evidence whose content is not the declared type, or that belongs to another content", async () => {
    const { disfrazada, ajena } = await ejecutar(
      Effect.gen(function* () {
        const permisos = yield* PermisosServicio;
        const { borrador } = yield* videoConEvidencia("V-0101");
        const otro = yield* videoConEvidencia("V-0102");
        return {
          disfrazada: yield* errorDe(
            permisos.subirEvidencia(
              borrador.id,
              { nombre: "foto.png", mime: "image/png", contenidoBase64: PDF },
              AUTOR,
            ),
          ),
          ajena: yield* errorDe(permisos.registrar(borrador.id, permiso(otro.evidencia.id), AUTOR)),
        };
      }),
    );

    expect(disfrazada).toBeInstanceOf(EvidenciaInvalida);
    expect(ajena).toBeInstanceOf(EvidenciaInvalida);
  });

  it("accepts a real PNG as evidence", async () => {
    const archivo = await ejecutar(
      Effect.gen(function* () {
        const permisos = yield* PermisosServicio;
        const { borrador } = yield* videoConEvidencia("V-0103");
        return yield* permisos.subirEvidencia(
          borrador.id,
          { nombre: "captura.png", mime: "image/png", contenidoBase64: PNG },
          AUTOR,
        );
      }),
    );

    expect(archivo.mime).toBe("image/png");
  });

  it("encrypts the holder of an image authorization and shows it only to who may read it", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const permisos = yield* PermisosServicio;
        const sql = yield* SqlClient.SqlClient;
        const { borrador, evidencia } = yield* videoConEvidencia("V-0104", true);
        yield* permisos.registrar(
          borrador.id,
          permiso(evidencia.id, {
            tipo: "autorizacion_imagen",
            titular: "Persona de demostración",
          }),
          AUTOR,
        );
        const [fila] = yield* sql<{ readonly titular: string }>`
          SELECT titular FROM catalogo.permiso_uso WHERE contenido_id = ${borrador.id}`;
        return {
          guardado: fila?.titular ?? "",
          paraQuienRegistro: (yield* permisos.listar(borrador.id, AUTOR))[0]?.permiso.titular,
          paraOtroAutor: (yield* permisos.listar(borrador.id, OTRO))[0]?.permiso.titular,
          paraRevisor: (yield* permisos.listar(borrador.id, REVISOR))[0]?.permiso.titular,
        };
      }),
    );

    expect(resultado.guardado.startsWith("enc:v1:")).toBe(true);
    expect(resultado.guardado).not.toContain("Persona");
    expect(resultado.paraQuienRegistro).toBe("Persona de demostración");
    expect(resultado.paraOtroAutor).toBe(TITULAR_PROTEGIDO);
    expect(resultado.paraRevisor).toBe("Persona de demostración");
  });

  it("renews a permit as a new version and keeps the old one in the history", async () => {
    const { lista, repetida } = await ejecutar(
      Effect.gen(function* () {
        const permisos = yield* PermisosServicio;
        const { borrador, evidencia } = yield* videoConEvidencia("V-0105");
        const primero = yield* permisos.registrar(borrador.id, permiso(evidencia.id), AUTOR);
        yield* permisos.registrar(
          borrador.id,
          permiso(evidencia.id, { vigenteHasta: "2028-12-31", reemplazaA: primero.permiso.id }),
          AUTOR,
        );
        return {
          lista: yield* permisos.listar(borrador.id, AUTOR),
          repetida: yield* errorDe(
            permisos.registrar(
              borrador.id,
              permiso(evidencia.id, { reemplazaA: primero.permiso.id }),
              AUTOR,
            ),
          ),
        };
      }),
    );

    expect(lista.map((item) => [item.permiso.version, item.actual])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect(repetida).toBeInstanceOf(PermisoInvalido);
  });

  it("retires published material when its last permit is revoked; only reviewers revoke", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const permisos = yield* PermisosServicio;
        const repo = yield* ContenidoRepo;
        const { borrador, evidencia } = yield* videoConEvidencia("V-0106");
        const registrado = yield* permisos.registrar(borrador.id, permiso(evidencia.id), AUTOR);
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        yield* flujo.publicar(borrador.id, REVISOR);
        const porAutor = yield* errorDe(
          permisos.revocar(registrado.permiso.id, "No aplica", AUTOR),
        );
        const revocado = yield* permisos.revocar(
          registrado.permiso.id,
          "El titular lo retiró",
          REVISOR,
        );
        return { porAutor, revocado, contenido: yield* repo.obtener(borrador.id) };
      }),
    );

    expect(resultado.porAutor).toBeInstanceOf(RolNoAutorizado);
    expect(resultado.revocado.estado).toBe("revocado");
    expect(resultado.revocado.permiso.motivoRevocacion).toBe("El titular lo retiró");
    expect(resultado.contenido.estado).toBe("retirado");
  });

  it("warns once about permits about to expire and retires material whose permit expired", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const flujo = yield* FlujoContenido;
        const permisos = yield* PermisosServicio;
        const repo = yield* ContenidoRepo;
        const { borrador, evidencia } = yield* videoConEvidencia("V-0107");
        yield* permisos.registrar(
          borrador.id,
          permiso(evidencia.id, { vigenteHasta: "2027-01-10" }),
          AUTOR,
        );
        yield* flujo.enviarARevision(borrador.id, AUTOR);
        yield* flujo.publicar(borrador.id, REVISOR);
        const primero = yield* permisos.revisarVencimientos("2026-12-20");
        const segundo = yield* permisos.revisarVencimientos("2026-12-21");
        const vencido = yield* permisos.revisarVencimientos("2027-01-11");
        return { primero, segundo, vencido, contenido: yield* repo.obtener(borrador.id) };
      }),
    );

    expect(resultado.primero.avisados.length).toBe(1);
    expect(resultado.primero.retirados).toEqual([]);
    expect(resultado.segundo.avisados).toEqual([]);
    expect(resultado.vencido.retirados).toEqual(["V-0107"]);
    expect(resultado.contenido.estado).toBe("retirado");
  });
});
