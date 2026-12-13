import {
  type AvanceContenido,
  type Contenido,
  ContenidoCompletado,
  ContenidoNoEncontrado,
  CursoConAvance,
  LeccionConAvance,
  ReglaPin,
  ResultadoAvances,
  completaContenido,
  reglaVigente,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { ContenidoRepo } from "./contenido-repo.ts";
import { TEMAS } from "./maestros.ts";
import { encolarEvento } from "./outbox.ts";
import { cerrarAutoestudios } from "./sesiones.ts";

const FilaProgreso = Schema.Struct({
  contenidoId: Schema.String,
  porcentaje: Schema.Number,
  estado: Schema.Literals(["iniciado", "completado"]),
});

const FilaRegla = Schema.Struct({ regla: ReglaPin });

/**
 * Caregiver progress on material and micro-courses (scope §6.9). Reports come in batches from the
 * PWA, possibly repeated after being offline: each `clientId` is applied once. Progress never goes
 * back, and completing content queues `ContenidoCompletado` once.
 */
export const crearProgreso = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const encolar = (evento: Parameters<typeof encolarEvento>[0]) =>
    Effect.provideService(encolarEvento(evento), SqlClient.SqlClient, sql);

  const progresoDe = (cuidadorId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT contenido_id, porcentaje, estado FROM catalogo.progreso_contenido
        WHERE cuidador_id = ${cuidadorId}`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaProgreso))(filas);
      return new Map(decodificadas.map((fila) => [fila.contenidoId, fila]));
    });

  const completar = (cuidadorId: string, contenido: Contenido) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        UPDATE catalogo.progreso_contenido
        SET estado = 'completado', porcentaje = 100, completado_en = now(), actualizado_en = now()
        WHERE cuidador_id = ${cuidadorId} AND contenido_id = ${contenido.id} AND estado <> 'completado'
        RETURNING contenido_id`;
      if (filas.length === 0) {
        return false;
      }
      const eje = TEMAS.find((tema) => tema.codigo === contenido.clasificacion.tema)?.eje;
      if (eje !== undefined) {
        yield* encolar(
          ContenidoCompletado.make({
            cuidadorId,
            contenidoId: contenido.id,
            tipo: contenido.tipo,
            eje,
            tema: contenido.clasificacion.tema,
            horasEquivalentes: contenido.horasEquivalentes,
            puntaje: null,
            completadoEn: new Date().toISOString(),
          }),
        );
      }
      return true;
    });

  /** Completes the published courses that use `contenidoId` once all their lessons are complete. */
  const revisarCursos = (cuidadorId: string, contenidoId: string) =>
    Effect.gen(function* () {
      const cursos = yield* sql<{ readonly id: string }>`
        SELECT DISTINCT c.id FROM catalogo.curso_leccion l
        JOIN catalogo.contenido c ON c.id = l.curso_id
        WHERE l.contenido_id = ${contenidoId} AND c.estado = 'publicado'`;
      const completados: Array<string> = [];
      for (const { id } of cursos) {
        const curso = yield* repo.obtener(id);
        if (curso.cuerpo.tipo !== "curso") {
          continue;
        }
        const progreso = yield* progresoDe(cuidadorId);
        const todas = curso.cuerpo.lecciones.every(
          (leccion) => progreso.get(leccion.contenidoId)?.estado === "completado",
        );
        if (!todas) {
          continue;
        }
        yield* sql`
          INSERT INTO catalogo.progreso_contenido (cuidador_id, contenido_id, porcentaje, estado)
          VALUES (${cuidadorId}, ${id}, 0, 'iniciado')
          ON CONFLICT (cuidador_id, contenido_id) DO NOTHING`;
        if (yield* completar(cuidadorId, curso)) {
          completados.push(curso.codigo);
        }
      }
      return completados;
    });

  const registrarAvances = (cuidadorId: string, avances: ReadonlyArray<AvanceContenido>) =>
    sql.withTransaction(
      Effect.gen(function* () {
        let aplicados = 0;
        let repetidos = 0;
        const completados: Array<string> = [];
        for (const avance of avances) {
          const nuevo = yield* sql`
            INSERT INTO catalogo.avance_recibido (client_id, cuidador_id, contenido_id)
            VALUES (${avance.clientId}, ${cuidadorId}, ${avance.contenidoId})
            ON CONFLICT (client_id) DO NOTHING
            RETURNING client_id`;
          if (nuevo.length === 0) {
            repetidos += 1;
            continue;
          }
          const contenido = yield* repo.obtenerPublicado(avance.contenidoId);
          yield* sql`
            INSERT INTO catalogo.progreso_contenido
              (cuidador_id, contenido_id, porcentaje, estado, segundos_vistos, ultima_posicion)
            VALUES (${cuidadorId}, ${contenido.id}, ${avance.porcentaje}, 'iniciado',
                    ${avance.segundosVistos}, ${avance.ultimaPosicion})
            ON CONFLICT (cuidador_id, contenido_id) DO UPDATE SET
              porcentaje = GREATEST(catalogo.progreso_contenido.porcentaje, EXCLUDED.porcentaje),
              segundos_vistos = catalogo.progreso_contenido.segundos_vistos + EXCLUDED.segundos_vistos,
              ultima_posicion = EXCLUDED.ultima_posicion,
              actualizado_en = now()`;
          aplicados += 1;
          const filas = yield* sql<{
            readonly porcentaje: number;
            readonly segundosVistos: number;
          }>`
            SELECT porcentaje, segundos_vistos FROM catalogo.progreso_contenido
            WHERE cuidador_id = ${cuidadorId} AND contenido_id = ${contenido.id}`;
          const acumulado = filas[0];
          if (
            acumulado !== undefined &&
            completaContenido(
              contenido.tipo,
              contenido.duracionMin,
              acumulado.porcentaje,
              acumulado.segundosVistos,
            ) &&
            (yield* completar(cuidadorId, contenido))
          ) {
            completados.push(contenido.codigo);
            completados.push(...(yield* revisarCursos(cuidadorId, contenido.id)));
          }
        }
        if (completados.length > 0) {
          // Completing content can finish a self-study session the caregiver registered in.
          yield* Effect.provideService(cerrarAutoestudios(cuidadorId), SqlClient.SqlClient, sql);
        }
        return new ResultadoAvances({ aplicados, repetidos, completados });
      }),
    );

  /** A published course with its lessons and the caregiver's progress (scope §5.1, `GET /cursos/{id}`). */
  const cursoConAvance = (cursoId: string, cuidadorId: string) =>
    Effect.gen(function* () {
      const curso = yield* repo.obtenerPublicado(cursoId);
      if (curso.cuerpo.tipo !== "curso") {
        return yield* new ContenidoNoEncontrado({ id: cursoId });
      }
      const progreso = yield* progresoDe(cuidadorId);
      const lecciones = yield* Effect.forEach(curso.cuerpo.lecciones, (leccion) =>
        Effect.map(repo.obtener(leccion.contenidoId), (contenido) => {
          const fila = progreso.get(contenido.id);
          return new LeccionConAvance({
            orden: leccion.orden,
            titulo: leccion.titulo,
            contenido,
            porcentaje: Math.round(fila?.porcentaje ?? 0),
            completada: fila?.estado === "completado",
          });
        }),
      );
      const hechas = lecciones.filter((leccion) => leccion.completada).length;
      return new CursoConAvance({
        curso,
        lecciones,
        porcentaje: lecciones.length === 0 ? 0 : Math.round((hechas / lecciones.length) * 100),
        completado: progreso.get(curso.id)?.estado === "completado",
      });
    });

  /** The PIN rule in force today (scope §6.6); E08 edits the rules, this only reads them. */
  const reglaPinVigente = Effect.gen(function* () {
    const filas = yield* sql`
      SELECT jsonb_build_object(
        'id', id, 'umbral', umbral, 'pesoSesion', peso_sesion, 'pesoMicrocurso', peso_microcurso,
        'pesoMaterial', peso_material, 'minSesionesReales', min_sesiones_reales,
        'topeMicrocursos', tope_microcursos,
        'vigenteDesde', to_char(vigente_desde, 'YYYY-MM-DD'),
        'vigenteHasta', to_char(vigente_hasta, 'YYYY-MM-DD')
      ) AS regla
      FROM catalogo.regla_pin`;
    const reglas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaRegla))(filas);
    const vigente = reglaVigente(
      reglas.map((fila) => fila.regla),
      new Date().toISOString().slice(0, 10),
    );
    if (vigente === undefined) {
      return yield* new ContenidoNoEncontrado({ id: "regla-pin" });
    }
    return vigente;
  });

  return { registrarAvances, cursoConAvance, reglaPinVigente };
});

export class ProgresoServicio extends Context.Service<
  ProgresoServicio,
  Effect.Success<typeof crearProgreso>
>()("@govtech/catalogo/ProgresoServicio") {}

export const ProgresoServicioLive = Layer.effect(ProgresoServicio, crearProgreso);
