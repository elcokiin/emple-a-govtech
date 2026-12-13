import {
  AsistenciaRegistrada,
  type Contenido,
  ContenidoNoEncontrado,
  type DatosSesion,
  Inscripcion,
  InscripcionNoPermitida,
  type MarcaAsistencia,
  RolNoAutorizado,
  Sesion,
  SesionConCupo,
  SesionDetalle,
  SesionInvalida,
  SesionNoEncontrada,
  type UsuarioCatalogo,
  cupoDe,
  estadoAlInscribirse,
  estadoInicialDeLider,
  fechaDeLaSesion,
  motivoSinAsistencia,
  motivoSinInscripcion,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { listarAdaptacionesDeSesion } from "./adaptaciones.ts";
import { ContenidoRepo } from "./contenido-repo.ts";
import { TEMAS } from "./maestros.ts";
import { encolarEvento } from "./outbox.ts";

const INSTANTE = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

/** Builds the `Sesion` document of row `s` in SQL, the same shape the contract decodes. */
const DOCUMENTO_SESION = `jsonb_build_object(
  'id', s.id,
  'titulo', s.titulo,
  'descripcion', s.descripcion,
  'tema', s.tema_codigo,
  'agenda', jsonb_strip_nulls(jsonb_build_object(
    'modalidad', s.modalidad,
    'inicio', to_char(s.inicio AT TIME ZONE 'UTC', ${INSTANTE}),
    'fin', to_char(s.fin AT TIME ZONE 'UTC', ${INSTANTE}),
    'lugar', s.lugar,
    'enlace', s.enlace,
    'cupo', s.cupo,
    'disponibleDesde', to_char(s.disponible_desde, 'YYYY-MM-DD'),
    'disponibleHasta', to_char(s.disponible_hasta, 'YYYY-MM-DD')
  )),
  'contenidoIds', COALESCE(
    (SELECT jsonb_agg(sc.contenido_id ORDER BY sc.orden)
     FROM catalogo.sesion_contenido sc WHERE sc.sesion_id = s.id),
    '[]'::jsonb),
  'estado', s.estado,
  'motivoCancelacion', s.motivo_cancelacion,
  'entidad', s.entidad_codigo,
  'motivoRechazo', s.motivo_rechazo,
  'creadaPor', s.creada_por,
  'creadaEn', to_char(s.creada_en AT TIME ZONE 'UTC', ${INSTANTE})
)`;

/** Seats taken: registered people keep their seat after attendance is taken. */
const OCUPAN_CUPO = `('inscrito', 'asistio', 'no_asistio')`;

const DOCUMENTO_INSCRIPCION = `jsonb_build_object(
  'sesionId', i.sesion_id,
  'cuidadorId', i.cuidador_id,
  'estado', i.estado,
  'posicionEspera', CASE WHEN i.estado = 'en_espera' THEN (
    SELECT count(*)::int FROM catalogo.inscripcion e
    WHERE e.sesion_id = i.sesion_id AND e.estado = 'en_espera' AND e.inscrito_en <= i.inscrito_en
  ) END,
  'inscritoEn', to_char(i.inscrito_en AT TIME ZONE 'UTC', ${INSTANTE})
)`;

const FilaResumen = Schema.Struct({
  sesion: Sesion,
  inscritos: Schema.Number,
  enEspera: Schema.Number,
  asistieron: Schema.Number,
});
const FilaInscripcion = Schema.Struct({ inscripcion: Inscripcion });

const EQUIPO = ["autor", "revisor"] as const;

/** Only the EHS team (authors and reviewers) schedules sessions and takes attendance. */
const verificarEquipo = (usuario: UsuarioCatalogo) =>
  usuario.roles.some((rol) => EQUIPO.some((equipo) => equipo === rol))
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: "autor" }));

/** Approving a leader's session needs a reviewer: trainers and admins. */
const verificarRevisor = (usuario: UsuarioCatalogo) =>
  usuario.roles.includes("revisor")
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: "revisor" }));

const esLider = (usuario: UsuarioCatalogo) => usuario.roles.includes("lider");

/**
 * The EHS team manages every session; a leader only the ones of their own entity. Anyone else gets
 * "not found", so a leader cannot learn about other entities' sessions.
 */
const verificarGestion = (usuario: UsuarioCatalogo, entidad: string | null, sesion: Sesion) => {
  if (esLider(usuario)) {
    return entidad !== null && sesion.entidad === entidad
      ? Effect.void
      : Effect.fail(new SesionNoEncontrada({ id: sesion.id }));
  }
  return verificarEquipo(usuario);
};

/** Sessions of another entity do not exist for a caregiver, unless they registered before. */
const visibleParaCuidador = (sesion: Sesion, entidad: string | null) =>
  sesion.entidad === null || sesion.entidad === entidad;

const ejeDe = (tema: string) => TEMAS.find((item) => item.codigo === tema)?.eje;

/**
 * Marks as attended the open self-study sessions of `cuidadorId` whose content is all complete, and
 * queues `AsistenciaRegistrada` for each. Runs after progress is saved and when someone registers,
 * inside the caller's transaction. Returns the sessions it closed.
 */
export const cerrarAutoestudios = (cuidadorId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const cerradas = yield* sql<{
      readonly id: string;
      readonly tema: string;
      readonly hasta: string;
    }>`
      UPDATE catalogo.inscripcion i
      SET estado = 'asistio', actualizado_en = now()
      FROM catalogo.sesion s
      WHERE s.id = i.sesion_id
        AND i.cuidador_id = ${cuidadorId}
        AND i.estado = 'inscrito'
        AND s.estado = 'programada'
        AND s.modalidad = 'virtual_asincronica'
        AND current_date BETWEEN s.disponible_desde AND s.disponible_hasta
        AND NOT EXISTS (
          SELECT 1 FROM catalogo.sesion_contenido sc
          WHERE sc.sesion_id = s.id AND NOT EXISTS (
            SELECT 1 FROM catalogo.progreso_contenido p
            WHERE p.cuidador_id = ${cuidadorId}
              AND p.contenido_id = sc.contenido_id
              AND p.estado = 'completado'
          )
        )
      RETURNING s.id, s.tema_codigo AS tema, to_char(s.disponible_hasta, 'YYYY-MM-DD') AS hasta`;
    for (const sesion of cerradas) {
      const eje = ejeDe(sesion.tema);
      if (eje !== undefined) {
        yield* encolarEvento(
          AsistenciaRegistrada.make({
            cuidadorId,
            sesionId: sesion.id,
            eje,
            tema: sesion.tema,
            modalidad: "virtual_asincronica",
            fecha: sesion.hasta,
            valida: true,
          }),
        );
      }
    }
    return cerradas.map((sesion) => sesion.id);
  });

/**
 * Sessions (in person, live online and self-study): the EHS team schedules them with catalog
 * content, caregivers register, a full session keeps a waiting line, and attendance counts as a
 * session for the PIN through `AsistenciaRegistrada`.
 */
export const crearSesiones = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const conSql = <A, E>(efecto: Effect.Effect<A, E, SqlClient.SqlClient>) =>
    Effect.provideService(efecto, SqlClient.SqlClient, sql);

  const inscripcionesDe = (condicion: ReturnType<typeof sql.and>) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT ${sql.literal(DOCUMENTO_INSCRIPCION)} AS inscripcion
        FROM catalogo.inscripcion i
        WHERE ${condicion}
        ORDER BY CASE i.estado WHEN 'en_espera' THEN 1 WHEN 'cancelado' THEN 2 ELSE 0 END,
                 i.inscrito_en`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaInscripcion))(filas);
      return decodificadas.map((fila) => fila.inscripcion);
    });

  const resumenes = (condicion: ReturnType<typeof sql.and>, cuidadorId: string | null) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT
          ${sql.literal(DOCUMENTO_SESION)} AS sesion,
          (SELECT count(*) FROM catalogo.inscripcion i
           WHERE i.sesion_id = s.id AND i.estado IN ${sql.literal(OCUPAN_CUPO)})::int AS inscritos,
          (SELECT count(*) FROM catalogo.inscripcion i
           WHERE i.sesion_id = s.id AND i.estado = 'en_espera')::int AS en_espera,
          (SELECT count(*) FROM catalogo.inscripcion i
           WHERE i.sesion_id = s.id AND i.estado = 'asistio')::int AS asistieron
        FROM catalogo.sesion s
        WHERE ${condicion}
        ORDER BY COALESCE(s.inicio, s.disponible_desde::timestamptz), s.titulo`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaResumen))(filas);
      const mias =
        cuidadorId === null
          ? new Map<string, Inscripcion>()
          : new Map(
              (yield* inscripcionesDe(sql.and([sql`i.cuidador_id = ${cuidadorId}`]))).map(
                (inscripcion) => [inscripcion.sesionId, inscripcion],
              ),
            );
      return decodificadas.map((fila) => {
        const cupo = cupoDe(fila.sesion.agenda);
        return new SesionConCupo({
          sesion: fila.sesion,
          inscritos: fila.inscritos,
          enEspera: fila.enEspera,
          asistieron: fila.asistieron,
          cuposLibres: cupo === null ? null : Math.max(0, cupo - fila.inscritos),
          miInscripcion: mias.get(fila.sesion.id) ?? null,
        });
      });
    });

  const resumen = (id: string, cuidadorId: string | null) =>
    Effect.gen(function* () {
      const [encontrado] = yield* resumenes(sql.and([sql`s.id = ${id}`]), cuidadorId);
      if (encontrado === undefined) {
        return yield* new SesionNoEncontrada({ id });
      }
      return encontrado;
    });

  /** Locks the session row so seat counting and the waiting line stay consistent. */
  const bloquear = (id: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`SELECT id FROM catalogo.sesion WHERE id = ${id} FOR UPDATE`;
      if (filas.length === 0) {
        return yield* new SesionNoEncontrada({ id });
      }
      return (yield* resumen(id, null)).sesion;
    });

  const inscripcion = (sesionId: string, cuidadorId: string) =>
    Effect.gen(function* () {
      const [encontrada] = yield* inscripcionesDe(
        sql.and([sql`i.sesion_id = ${sesionId}`, sql`i.cuidador_id = ${cuidadorId}`]),
      );
      return encontrada;
    });

  const verificarContenidos = (ids: ReadonlyArray<string>) =>
    Effect.forEach(ids, (id) =>
      repo
        .obtenerPublicado(id)
        .pipe(
          Effect.catchTag("ContenidoNoEncontrado", () =>
            Effect.fail(
              new SesionInvalida({ motivo: `El contenido ${id} no está publicado en el catálogo` }),
            ),
          ),
        ),
    );

  /**
   * Schedules a session. A leader schedules for their entity, with content enabled for leaders, and
   * an in-person session waits for approval; the EHS team schedules sessions open to everyone.
   */
  const programar = (datos: DatosSesion, usuario: UsuarioCatalogo, entidad: string | null = null) =>
    Effect.gen(function* () {
      const deLider = esLider(usuario);
      if (deLider && entidad === null) {
        return yield* new SesionInvalida({ motivo: "No tienes una entidad asignada" });
      }
      if (!deLider) {
        yield* verificarEquipo(usuario);
      }
      if (ejeDe(datos.tema) === undefined) {
        return yield* new SesionInvalida({ motivo: `El tema ${datos.tema} no está en la matriz` });
      }
      const agenda = datos.agenda;
      const ahora = new Date();
      const yaPaso =
        agenda.modalidad === "virtual_asincronica"
          ? agenda.disponibleHasta < ahora.toISOString().slice(0, 10)
          : Date.parse(agenda.inicio) <= ahora.getTime();
      if (yaPaso) {
        return yield* new SesionInvalida({ motivo: "La fecha de la sesión ya pasó" });
      }
      yield* verificarContenidos(datos.contenidoIds);
      if (deLider) {
        yield* verificarHabilitados(datos.contenidoIds);
      }
      const estado = deLider ? estadoInicialDeLider(agenda) : "programada";
      const id = crypto.randomUUID();
      const vivo = agenda.modalidad === "virtual_asincronica" ? null : agenda;
      const autoestudio = agenda.modalidad === "virtual_asincronica" ? agenda : null;
      yield* sql.withTransaction(
        Effect.gen(function* () {
          yield* sql`
            INSERT INTO catalogo.sesion (
              id, titulo, descripcion, tema_codigo, modalidad, inicio, fin, lugar, enlace, cupo,
              disponible_desde, disponible_hasta, creada_por, estado, entidad_codigo)
            VALUES (
              ${id}, ${datos.titulo}, ${datos.descripcion}, ${datos.tema}, ${agenda.modalidad},
              ${vivo?.inicio ?? null}, ${vivo?.fin ?? null},
              ${agenda.modalidad === "presencial" ? agenda.lugar : null},
              ${agenda.modalidad === "virtual_sincronica" ? agenda.enlace : null},
              ${vivo?.cupo ?? null},
              ${autoestudio?.disponibleDesde ?? null}, ${autoestudio?.disponibleHasta ?? null},
              ${usuario.id}, ${estado}, ${deLider ? entidad : null})`;
          for (const [indice, contenidoId] of datos.contenidoIds.entries()) {
            yield* sql`
              INSERT INTO catalogo.sesion_contenido (sesion_id, contenido_id, orden)
              VALUES (${id}, ${contenidoId}, ${indice + 1})`;
          }
        }),
      );
      return (yield* resumen(id, null)).sesion;
    });

  /** Content a leader may use: published and enabled by the EHS team. */
  const verificarHabilitados = (ids: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      for (const id of ids) {
        const filas = yield* sql`SELECT 1 FROM catalogo.contenido_lider WHERE contenido_id = ${id}`;
        if (filas.length === 0) {
          return yield* new SesionInvalida({
            motivo: "Uno de los contenidos no está habilitado para líderes",
          });
        }
      }
    });

  /** Every session of an entity, for its leader. */
  const listarDeEntidad = (entidad: string) =>
    resumenes(sql.and([sql`s.entidad_codigo = ${entidad}`]), null);

  const listar = (usuario: UsuarioCatalogo) =>
    Effect.flatMap(verificarEquipo(usuario), () => resumenes(sql.and([sql`true`]), null));

  /** What a caregiver can join, plus every session they are or were registered in. */
  const disponibles = (cuidadorId: string, entidad: string | null = null) =>
    resumenes(
      sql.and([
        sql`(
          (s.estado = 'programada'
            AND (s.entidad_codigo IS NULL OR s.entidad_codigo = ${entidad})
            AND (s.inicio > now() OR s.disponible_hasta >= current_date))
          OR EXISTS (
            SELECT 1 FROM catalogo.inscripcion i
            WHERE i.sesion_id = s.id AND i.cuidador_id = ${cuidadorId} AND i.estado <> 'cancelado'
          )
        )`,
      ]),
      cuidadorId,
    );

  /**
   * A session with its content. For a caregiver (`cuidadorId` set) a session of another entity is
   * not found unless they were registered in it.
   */
  const detalle = (id: string, cuidadorId: string | null, entidad: string | null = null) =>
    Effect.gen(function* () {
      const encontrado = yield* resumen(id, cuidadorId);
      if (
        cuidadorId !== null &&
        encontrado.miInscripcion === null &&
        !visibleParaCuidador(encontrado.sesion, entidad)
      ) {
        return yield* new SesionNoEncontrada({ id });
      }
      const contenidos: ReadonlyArray<Contenido> = yield* Effect.forEach(
        encontrado.sesion.contenidoIds,
        (contenidoId) => repo.obtener(contenidoId),
      );
      const adaptaciones = yield* conSql(listarAdaptacionesDeSesion(id));
      return new SesionDetalle({ resumen: encontrado, contenidos, adaptaciones });
    }).pipe(
      Effect.catchTag("ContenidoNoEncontrado", (error: ContenidoNoEncontrado) => Effect.die(error)),
    );

  const inscribirse = (sesionId: string, cuidadorId: string, entidad: string | null = null) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const sesion = yield* bloquear(sesionId);
        if (!visibleParaCuidador(sesion, entidad)) {
          return yield* new SesionNoEncontrada({ id: sesionId });
        }
        const motivo = motivoSinInscripcion(sesion, new Date());
        if (motivo !== undefined) {
          return yield* new InscripcionNoPermitida({ motivo });
        }
        const actual = yield* inscripcion(sesionId, cuidadorId);
        if (actual !== undefined && actual.estado !== "cancelado") {
          return yield* new InscripcionNoPermitida({
            motivo:
              actual.estado === "en_espera"
                ? "Ya estás en la lista de espera"
                : "Ya estás inscrito en esta sesión",
          });
        }
        const [ocupados] = yield* sql<{ readonly cantidad: number }>`
          SELECT count(*)::int AS cantidad FROM catalogo.inscripcion
          WHERE sesion_id = ${sesionId} AND estado IN ${sql.literal(OCUPAN_CUPO)}`;
        const estado = estadoAlInscribirse(cupoDe(sesion.agenda), ocupados?.cantidad ?? 0);
        yield* sql`
          INSERT INTO catalogo.inscripcion (sesion_id, cuidador_id, estado)
          VALUES (${sesionId}, ${cuidadorId}, ${estado})
          ON CONFLICT (sesion_id, cuidador_id) DO UPDATE SET
            estado = EXCLUDED.estado, inscrito_en = clock_timestamp(), actualizado_en = now(),
            asistencia_marcada_por = NULL`;
        yield* conSql(cerrarAutoestudios(cuidadorId));
        const guardada = yield* inscripcion(sesionId, cuidadorId);
        return guardada ?? (yield* Effect.die(new Error("La inscripción no quedó guardada")));
      }),
    );

  /** Cancels a registration; a freed seat goes to the first person in line. */
  const cancelarInscripcion = (sesionId: string, cuidadorId: string) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const sesion = yield* bloquear(sesionId);
        const motivo = motivoSinInscripcion(sesion, new Date());
        if (motivo !== undefined) {
          return yield* new InscripcionNoPermitida({ motivo });
        }
        const actual = yield* inscripcion(sesionId, cuidadorId);
        if (
          actual === undefined ||
          (actual.estado !== "inscrito" && actual.estado !== "en_espera")
        ) {
          return yield* new InscripcionNoPermitida({ motivo: "No estás inscrito en esta sesión" });
        }
        yield* sql`
          UPDATE catalogo.inscripcion SET estado = 'cancelado', actualizado_en = now()
          WHERE sesion_id = ${sesionId} AND cuidador_id = ${cuidadorId}`;
        if (actual.estado === "inscrito") {
          yield* sql`
            UPDATE catalogo.inscripcion SET estado = 'inscrito', actualizado_en = now()
            WHERE (sesion_id, cuidador_id) = (
              SELECT sesion_id, cuidador_id FROM catalogo.inscripcion
              WHERE sesion_id = ${sesionId} AND estado = 'en_espera'
              ORDER BY inscrito_en LIMIT 1)`;
        }
        const guardada = yield* inscripcion(sesionId, cuidadorId);
        return guardada ?? (yield* Effect.die(new Error("La inscripción desapareció")));
      }),
    );

  const cancelar = (
    sesionId: string,
    motivo: string,
    usuario: UsuarioCatalogo,
    entidad: string | null = null,
  ) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const sesion = yield* bloquear(sesionId);
        yield* verificarGestion(usuario, entidad, sesion);
        if (sesion.estado === "cancelada") {
          return yield* new InscripcionNoPermitida({ motivo: "La sesión ya estaba cancelada" });
        }
        const sinInscripcion = motivoSinInscripcion(sesion, new Date());
        if (sinInscripcion !== undefined && sesion.estado === "programada") {
          return yield* new InscripcionNoPermitida({
            motivo: `No se puede cancelar: ${sinInscripcion.toLowerCase()}`,
          });
        }
        yield* sql`
          UPDATE catalogo.sesion SET estado = 'cancelada', motivo_cancelacion = ${motivo}
          WHERE id = ${sesionId}`;
        return (yield* resumen(sesionId, null)).sesion;
      }),
    );

  const inscripciones = (
    sesionId: string,
    usuario: UsuarioCatalogo,
    entidad: string | null = null,
  ) =>
    Effect.gen(function* () {
      yield* verificarGestion(usuario, entidad, (yield* resumen(sesionId, null)).sesion);
      return yield* inscripcionesDe(sql.and([sql`i.sesion_id = ${sesionId}`]));
    });

  /** Takes attendance of a live session; attending queues `AsistenciaRegistrada`. */
  const marcarAsistencia = (
    sesionId: string,
    marca: MarcaAsistencia,
    usuario: UsuarioCatalogo,
    entidad: string | null = null,
  ) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const sesion = yield* bloquear(sesionId);
        yield* verificarGestion(usuario, entidad, sesion);
        const motivo = motivoSinAsistencia(sesion, new Date());
        if (motivo !== undefined) {
          return yield* new InscripcionNoPermitida({ motivo });
        }
        const actual = yield* inscripcion(sesionId, marca.cuidadorId);
        if (
          actual === undefined ||
          (actual.estado !== "inscrito" &&
            actual.estado !== "asistio" &&
            actual.estado !== "no_asistio")
        ) {
          return yield* new InscripcionNoPermitida({
            motivo: "Solo se marca la asistencia de quien tiene cupo",
          });
        }
        const nuevo = marca.asistio ? "asistio" : "no_asistio";
        yield* sql`
          UPDATE catalogo.inscripcion
          SET estado = ${nuevo}, actualizado_en = now(), asistencia_marcada_por = ${usuario.id}
          WHERE sesion_id = ${sesionId} AND cuidador_id = ${marca.cuidadorId}`;
        const eje = ejeDe(sesion.tema);
        // A first "attended" counts; switching it back sends a correction that no longer counts.
        const cambia = marca.asistio ? actual.estado !== "asistio" : actual.estado === "asistio";
        if (cambia && eje !== undefined) {
          yield* conSql(
            encolarEvento(
              AsistenciaRegistrada.make({
                cuidadorId: marca.cuidadorId,
                sesionId,
                eje,
                tema: sesion.tema,
                modalidad: sesion.agenda.modalidad,
                fecha: fechaDeLaSesion(sesion.agenda),
                valida: marca.asistio,
              }),
            ),
          );
        }
        const guardada = yield* inscripcion(sesionId, marca.cuidadorId);
        return guardada ?? (yield* Effect.die(new Error("La inscripción desapareció")));
      }),
    );

  /** A trainer or admin approves a leader's pending session: registration opens. */
  const aprobar = (sesionId: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* verificarRevisor(usuario);
        const sesion = yield* bloquear(sesionId);
        if (sesion.estado !== "pendiente") {
          return yield* new InscripcionNoPermitida({ motivo: "La sesión no espera aprobación" });
        }
        yield* sql`
          UPDATE catalogo.sesion SET estado = 'programada', revisada_por = ${usuario.id}
          WHERE id = ${sesionId}`;
        return (yield* resumen(sesionId, null)).sesion;
      }),
    );

  /** A trainer or admin turns down a pending session, with a reason the leader sees. */
  const rechazar = (sesionId: string, motivo: string, usuario: UsuarioCatalogo) =>
    sql.withTransaction(
      Effect.gen(function* () {
        yield* verificarRevisor(usuario);
        const sesion = yield* bloquear(sesionId);
        if (sesion.estado !== "pendiente") {
          return yield* new InscripcionNoPermitida({ motivo: "La sesión no espera aprobación" });
        }
        yield* sql`
          UPDATE catalogo.sesion
          SET estado = 'rechazada', motivo_rechazo = ${motivo}, revisada_por = ${usuario.id}
          WHERE id = ${sesionId}`;
        return (yield* resumen(sesionId, null)).sesion;
      }),
    );

  return {
    programar,
    listar,
    listarDeEntidad,
    aprobar,
    rechazar,
    disponibles,
    detalle,
    inscribirse,
    cancelarInscripcion,
    cancelar,
    inscripciones,
    marcarAsistencia,
  };
});

type ServicioSesiones = Effect.Success<typeof crearSesiones>;

export class SesionesServicio extends Context.Service<SesionesServicio, ServicioSesiones>()(
  "@govtech/catalogo/SesionesServicio",
) {}

export const SesionesServicioLive = Layer.effect(SesionesServicio, crearSesiones);
