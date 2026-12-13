import {
  Contenido,
  ContenidoNoEncontrado,
  type EstadoContenido,
  type FiltroCasos,
  type FiltroContenidos,
  ProtocoloConCasos,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import type { SqlError } from "effect/sql/SqlError";

const FilaDocumento = Schema.Struct({ documento: Contenido });
const decodificarFilas = Schema.decodeUnknownEffect(Schema.Array(FilaDocumento));

/** The body as stored: course lessons live in their own table, not in the JSON. */
const cuerpoAlmacenado = (contenido: Contenido) => {
  if (contenido.cuerpo.tipo !== "curso") {
    return contenido.cuerpo;
  }
  const { lecciones: _lecciones, ...resto } = contenido.cuerpo;
  return resto;
};

/** Versioned content of the catalog. */
export class ContenidoRepo extends Context.Service<
  ContenidoRepo,
  {
    /** Stores a new version with its competencies and lessons, in one transaction. */
    readonly insertar: (contenido: Contenido) => Effect.Effect<void, SqlError>;
    readonly obtener: (
      id: string,
    ) => Effect.Effect<Contenido, ContenidoNoEncontrado | SqlError | Schema.SchemaError>;
    /** Published content only, filtered (scope §5.1). */
    readonly listarPublicados: (
      filtro: FiltroContenidos,
    ) => Effect.Effect<ReadonlyArray<Contenido>, SqlError | Schema.SchemaError>;
    /** One published version by id; drafts and retired versions count as not found. */
    readonly obtenerPublicado: (
      id: string,
    ) => Effect.Effect<Contenido, ContenidoNoEncontrado | SqlError | Schema.SchemaError>;
    /** The published protocol with this code and its published cases. */
    readonly obtenerProtocolo: (
      codigo: string,
    ) => Effect.Effect<ProtocoloConCasos, ContenidoNoEncontrado | SqlError | Schema.SchemaError>;
    /** Replaces the editable fields of a version and its competencies and lessons. */
    readonly reemplazar: (contenido: Contenido) => Effect.Effect<void, SqlError>;
    /** Every version for the console, optionally in one status, newest first. */
    readonly listar: (
      estado: EstadoContenido | undefined,
    ) => Effect.Effect<ReadonlyArray<Contenido>, SqlError | Schema.SchemaError>;
    /** Published practice cases, filtered by protocol, channel and difficulty (scope §5.1). */
    readonly listarCasos: (
      filtro: FiltroCasos,
    ) => Effect.Effect<ReadonlyArray<Contenido>, SqlError | Schema.SchemaError>;
  }
>()("@govtech/catalogo/ContenidoRepo") {}

export const ContenidoRepoLive = Layer.effect(
  ContenidoRepo,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const insertar = (contenido: Contenido) =>
      sql.withTransaction(
        Effect.gen(function* () {
          const c = contenido.clasificacion;
          yield* sql`
            INSERT INTO catalogo.contenido (
              id, codigo, version, tipo, estado, titulo, descripcion,
              tema_codigo, subtema_id, ciclo, temas_relacionados, modalidades,
              poblacion_objetivo, canales, roles, cuerpo, fuente_ref, duracion_min,
              horas_equivalentes, autor_id, revisor_id, revisar_antes_de,
              fuente_externa, id_externo, actualizado_en
            ) VALUES (
              ${contenido.id}, ${contenido.codigo}, ${contenido.version}, ${contenido.tipo},
              ${contenido.estado}, ${contenido.titulo}, ${contenido.descripcion},
              ${c.tema}, ${c.subtemaId}, ${c.ciclo}, ${c.temasRelacionados}, ${c.modalidades},
              ${c.poblacionObjetivo}, ${c.canales}, ${c.roles},
              ${JSON.stringify(cuerpoAlmacenado(contenido))}::jsonb, ${contenido.fuenteRef},
              ${contenido.duracionMin}, ${contenido.horasEquivalentes}, ${contenido.autorId},
              ${contenido.revisorId}, ${contenido.revisarAntesDe}, ${contenido.fuenteExterna},
              ${contenido.idExterno}, ${contenido.actualizadoEn}
            )`;
          for (const item of c.competencias) {
            yield* sql`
              INSERT INTO catalogo.contenido_competencia (contenido_id, competencia, peso)
              VALUES (${contenido.id}, ${item.competencia}, ${item.peso})`;
          }
          if (contenido.cuerpo.tipo === "curso") {
            for (const leccion of contenido.cuerpo.lecciones) {
              yield* sql`
                INSERT INTO catalogo.curso_leccion (curso_id, orden, titulo, contenido_id, obligatoria)
                VALUES (${contenido.id}, ${leccion.orden}, ${leccion.titulo},
                        ${leccion.contenidoId}, ${leccion.obligatoria})`;
            }
          }
        }),
      );

    const escribirRelaciones = (contenido: Contenido) =>
      Effect.gen(function* () {
        for (const item of contenido.clasificacion.competencias) {
          yield* sql`
            INSERT INTO catalogo.contenido_competencia (contenido_id, competencia, peso)
            VALUES (${contenido.id}, ${item.competencia}, ${item.peso})`;
        }
        if (contenido.cuerpo.tipo === "curso") {
          for (const leccion of contenido.cuerpo.lecciones) {
            yield* sql`
              INSERT INTO catalogo.curso_leccion (curso_id, orden, titulo, contenido_id, obligatoria)
              VALUES (${contenido.id}, ${leccion.orden}, ${leccion.titulo},
                      ${leccion.contenidoId}, ${leccion.obligatoria})`;
          }
        }
      });

    const reemplazar = (contenido: Contenido) =>
      sql.withTransaction(
        Effect.gen(function* () {
          const c = contenido.clasificacion;
          yield* sql`
            UPDATE catalogo.contenido SET
              tipo = ${contenido.tipo}, estado = ${contenido.estado}, titulo = ${contenido.titulo},
              descripcion = ${contenido.descripcion}, tema_codigo = ${c.tema},
              subtema_id = ${c.subtemaId}, ciclo = ${c.ciclo},
              temas_relacionados = ${c.temasRelacionados}, modalidades = ${c.modalidades},
              poblacion_objetivo = ${c.poblacionObjetivo}, canales = ${c.canales}, roles = ${c.roles},
              cuerpo = ${JSON.stringify(cuerpoAlmacenado(contenido))}::jsonb,
              fuente_ref = ${contenido.fuenteRef}, duracion_min = ${contenido.duracionMin},
              horas_equivalentes = ${contenido.horasEquivalentes},
              revisor_id = ${contenido.revisorId}, revisar_antes_de = ${contenido.revisarAntesDe},
              actualizado_en = ${contenido.actualizadoEn}
            WHERE id = ${contenido.id}`;
          yield* sql`DELETE FROM catalogo.contenido_competencia WHERE contenido_id = ${contenido.id}`;
          yield* sql`DELETE FROM catalogo.curso_leccion WHERE curso_id = ${contenido.id}`;
          yield* escribirRelaciones(contenido);
        }),
      );

    const listar = (estado: EstadoContenido | undefined) =>
      Effect.gen(function* () {
        const filas = yield* sql`
          SELECT d.documento FROM catalogo.contenido_documento d
          JOIN catalogo.contenido c ON c.id = d.id
          WHERE ${estado === undefined ? sql`true` : sql`d.estado = ${estado}`}
          ORDER BY c.actualizado_en DESC, d.codigo`;
        const decodificadas = yield* decodificarFilas(filas);
        return decodificadas.map((fila) => fila.documento);
      });

    const obtener = (id: string) =>
      Effect.gen(function* () {
        const filas = yield* sql`
          SELECT documento FROM catalogo.contenido_documento WHERE id = ${id}`;
        const [fila] = yield* decodificarFilas(filas);
        if (fila === undefined) {
          return yield* new ContenidoNoEncontrado({ id });
        }
        return fila.documento;
      });

    const listarPublicados = (filtro: FiltroContenidos) =>
      Effect.gen(function* () {
        const condiciones = [sql`estado = 'publicado'`];
        if (filtro.tipo !== undefined) {
          condiciones.push(sql`tipo = ${filtro.tipo}`);
        }
        if (filtro.eje !== undefined) {
          condiciones.push(sql`eje_codigo = ${filtro.eje}`);
        }
        if (filtro.tema !== undefined) {
          condiciones.push(
            filtro.incluirRelacionados === true
              ? sql`(tema_codigo = ${filtro.tema} OR ${filtro.tema} = ANY (temas_relacionados))`
              : sql`tema_codigo = ${filtro.tema}`,
          );
        }
        if (filtro.subtemaId !== undefined) {
          condiciones.push(sql`subtema_id = ${filtro.subtemaId}`);
        }
        if (filtro.ciclo !== undefined) {
          condiciones.push(sql`ciclo = ${filtro.ciclo}`);
        }
        if (filtro.modalidad !== undefined) {
          condiciones.push(sql`${filtro.modalidad} = ANY (modalidades)`);
        }
        if (filtro.canal !== undefined) {
          condiciones.push(sql`${filtro.canal} = ANY (canales)`);
        }
        if (filtro.competencia !== undefined) {
          condiciones.push(sql`EXISTS (
            SELECT 1 FROM catalogo.contenido_competencia cc
            WHERE cc.contenido_id = catalogo.contenido_documento.id
              AND cc.competencia = ${filtro.competencia})`);
        }
        const filas = yield* sql`
          SELECT documento FROM catalogo.contenido_documento
          WHERE ${sql.and(condiciones)}
          ORDER BY tema_codigo, ciclo, codigo`;
        const decodificadas = yield* decodificarFilas(filas);
        return decodificadas.map((fila) => fila.documento);
      });

    const obtenerPublicado = (id: string) =>
      Effect.gen(function* () {
        const filas = yield* sql`
          SELECT documento FROM catalogo.contenido_documento
          WHERE id = ${id} AND estado = 'publicado'`;
        const [fila] = yield* decodificarFilas(filas);
        if (fila === undefined) {
          return yield* new ContenidoNoEncontrado({ id });
        }
        return fila.documento;
      });

    const listarCasos = (filtro: FiltroCasos) =>
      Effect.gen(function* () {
        const condiciones = [sql`estado = 'publicado'`, sql`tipo = 'caso'`];
        if (filtro.protocolo !== undefined) {
          condiciones.push(sql`documento -> 'cuerpo' ->> 'protocoloCodigo' = ${filtro.protocolo}`);
        }
        if (filtro.canal !== undefined) {
          condiciones.push(sql`documento -> 'cuerpo' ->> 'canal' = ${filtro.canal}`);
        }
        if (filtro.dificultad !== undefined) {
          condiciones.push(sql`documento -> 'cuerpo' ->> 'dificultad' = ${filtro.dificultad}`);
        }
        const filas = yield* sql`
          SELECT documento FROM catalogo.contenido_documento
          WHERE ${sql.and(condiciones)}
          ORDER BY codigo`;
        const decodificadas = yield* decodificarFilas(filas);
        return decodificadas.map((fila) => fila.documento);
      });

    const obtenerProtocolo = (codigo: string) =>
      Effect.gen(function* () {
        const filas = yield* sql`
          SELECT documento FROM catalogo.contenido_documento
          WHERE codigo = ${codigo} AND tipo = 'protocolo' AND estado = 'publicado'`;
        const [fila] = yield* decodificarFilas(filas);
        if (fila === undefined) {
          return yield* new ContenidoNoEncontrado({ id: codigo });
        }
        const casos = yield* listarCasos({ protocolo: codigo });
        return new ProtocoloConCasos({ protocolo: fila.documento, casos });
      });

    return ContenidoRepo.of({
      insertar,
      obtener,
      listarPublicados,
      obtenerPublicado,
      obtenerProtocolo,
      listarCasos,
      reemplazar,
      listar,
    });
  }),
);
