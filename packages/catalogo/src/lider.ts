import {
  type Contenido,
  Entidad,
  MINIMO_PERSONAS_ENTIDAD,
  MiembroEntidad,
  type PedidoRecomendacion,
  PropuestaSesion,
  RolNoAutorizado,
  SinEntidad,
  TotalesEntidad,
  type UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { ContenidoRepo } from "./contenido-repo.ts";
import { TEMAS } from "./maestros.ts";

/** How many contents a proposal takes: a self-study course needs more than a live session. */
const CONTENIDOS_POR_PROPUESTA = { virtual_asincronica: 5, presencial: 3, virtual_sincronica: 3 };

const verificarEquipo = (usuario: UsuarioCatalogo) =>
  usuario.roles.includes("autor") || usuario.roles.includes("revisor")
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: "revisor" }));

const nombreTema = (codigo: string) =>
  TEMAS.find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

/** Words in almost every content of the catalog: they say nothing about the goal. */
const COMUNES = new Set([
  "servicio",
  "servicios",
  "atencion",
  "atender",
  "personas",
  "persona",
  "ciudadania",
  "ciudadano",
  "ciudadanos",
  "mejor",
  "mejorar",
  "equipo",
  "para",
  "como",
  "cuando",
  "esta",
  "este",
  "sobre",
]);

/** Lower-case words of 4 letters or more, without accents, to match the leader's goal. */
const palabras = (texto: string) =>
  new Set(
    texto
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/u)
      .filter((palabra) => palabra.length >= 4 && !COMUNES.has(palabra)),
  );

/**
 * A proposal built without AI, used when the model is not configured or does not answer. It picks
 * the topic whose enabled content best matches the leader's goal; with no match, the least
 * practiced topic that has at least two enabled contents; then the one with the most content.
 */
export const propuestaPorReglas = (
  pedido: PedidoRecomendacion,
  contenidos: ReadonlyArray<Contenido>,
  temasPorReforzar: ReadonlyArray<string>,
): PropuestaSesion | undefined => {
  const objetivo = palabras(pedido.objetivo);
  const coincidencias = (contenido: Contenido) =>
    [...palabras(`${contenido.titulo} ${contenido.descripcion}`)].filter((palabra) =>
      objetivo.has(palabra),
    ).length;
  const porTema = (tema: string) =>
    contenidos.filter((contenido) => contenido.clasificacion.tema === tema);
  const temas = [...new Set(contenidos.map((contenido) => contenido.clasificacion.tema))];
  const puntaje = (tema: string) =>
    porTema(tema).reduce((suma, contenido) => suma + coincidencias(contenido), 0);
  const porObjetivo = temas
    .filter((tema) => puntaje(tema) > 0)
    .toSorted((a, b) => puntaje(b) - puntaje(a))[0];
  const porReforzar = temasPorReforzar.find((codigo) => porTema(codigo).length >= 2);
  const tema =
    porObjetivo ??
    porReforzar ??
    temas.toSorted((a, b) => porTema(b).length - porTema(a).length)[0];
  if (tema === undefined) {
    return undefined;
  }
  const elegidos = porTema(tema)
    .toSorted(
      (a, b) =>
        coincidencias(b) - coincidencias(a) || a.clasificacion.ciclo - b.clasificacion.ciclo,
    )
    .slice(0, CONTENIDOS_POR_PROPUESTA[pedido.modalidad])
    .toSorted((a, b) => a.clasificacion.ciclo - b.clasificacion.ciclo);
  const motivo =
    porObjetivo === undefined
      ? tema === porReforzar
        ? "Es el tema en el que tu entidad ha hecho menos actividades."
        : "Es el tema con más contenido habilitado para líderes."
      : "Es el tema cuyo contenido habilitado se relaciona más con lo que quieres fortalecer.";
  return new PropuestaSesion({
    titulo:
      pedido.modalidad === "virtual_asincronica"
        ? `Curso: ${nombreTema(tema)}`
        : `Sesión: ${nombreTema(tema)}`,
    descripcion: pedido.objetivo,
    tema,
    contenidoIds: elegidos.map((contenido) => contenido.id),
    justificacion: `${motivo} Elegimos ${elegidos.length === 1 ? "1 contenido" : `${elegidos.length} contenidos`}, de lo más básico a lo más avanzado.`,
    origen: "reglas",
  });
};

const FilaTotales = Schema.Struct({
  activos: Schema.Number,
  completados: Schema.Number,
  asistencias: Schema.Number,
  insignias: Schema.Number,
});

/**
 * What leaders need from the catalog: entities and who belongs to each, the content the EHS team
 * enables for leaders, and the totals of an entity (only from `MINIMO_PERSONAS_ENTIDAD` people).
 */
export const crearLider = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;

  const entidades = Effect.gen(function* () {
    const filas = yield* sql`
      SELECT codigo, nombre, descripcion, tramites_frecuentes, canales_principales,
             poblacion_frecuente, color_primario
      FROM catalogo.entidad
      ORDER BY nombre`;
    return yield* Schema.decodeUnknownEffect(Schema.Array(Entidad))(filas);
  });

  const miembros = Effect.gen(function* () {
    const filas = yield* sql`
      SELECT usuario_id, entidad_codigo AS entidad FROM catalogo.miembro_entidad`;
    return yield* Schema.decodeUnknownEffect(Schema.Array(MiembroEntidad))(filas);
  });

  /** The entity of a user, if an administrator assigned one. */
  const entidadDe = (usuarioId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql<{ readonly entidad: string }>`
        SELECT entidad_codigo AS entidad FROM catalogo.miembro_entidad
        WHERE usuario_id = ${usuarioId}`;
      return Option.fromNullishOr(filas[0]?.entidad);
    });

  const entidad = (codigo: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT codigo, nombre, descripcion, tramites_frecuentes, canales_principales,
               poblacion_frecuente, color_primario
        FROM catalogo.entidad
        WHERE codigo = ${codigo}`;
      const [encontrada] = yield* Schema.decodeUnknownEffect(Schema.Array(Entidad))(filas);
      return encontrada ?? (yield* new SinEntidad({ motivo: `La entidad ${codigo} no existe` }));
    });

  /** Assigns a user to an entity, or removes them from it with `null`. */
  const asignar = (usuarioId: string, codigo: string | null) =>
    Effect.gen(function* () {
      if (codigo === null) {
        yield* sql`DELETE FROM catalogo.miembro_entidad WHERE usuario_id = ${usuarioId}`;
        return codigo;
      }
      yield* entidad(codigo);
      yield* sql`
        INSERT INTO catalogo.miembro_entidad (usuario_id, entidad_codigo)
        VALUES (${usuarioId}, ${codigo})
        ON CONFLICT (usuario_id) DO UPDATE SET
          entidad_codigo = EXCLUDED.entidad_codigo, asignado_en = now()`;
      return codigo;
    });

  const habilitados = Effect.gen(function* () {
    const filas = yield* sql<{ readonly contenidoId: string }>`
      SELECT contenido_id FROM catalogo.contenido_lider ORDER BY habilitado_en`;
    return filas.map((fila) => fila.contenidoId);
  });

  /** The EHS team enables or disables a published content for leaders. */
  const habilitar = (contenidoId: string, habilitado: boolean, usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* verificarEquipo(usuario);
      if (!habilitado) {
        yield* sql`DELETE FROM catalogo.contenido_lider WHERE contenido_id = ${contenidoId}`;
        return habilitado;
      }
      yield* repo.obtenerPublicado(contenidoId);
      yield* sql`
        INSERT INTO catalogo.contenido_lider (contenido_id, habilitado_por)
        VALUES (${contenidoId}, ${usuario.id})
        ON CONFLICT (contenido_id) DO NOTHING`;
      return habilitado;
    });

  /** Published content enabled for leaders. Retired content drops out on its own. */
  const contenidosParaLider = Effect.gen(function* () {
    const ids = yield* habilitados;
    const contenidos = yield* Effect.forEach(ids, (id) =>
      repo.obtenerPublicado(id).pipe(
        Effect.map(Option.some),
        Effect.catchTag("ContenidoNoEncontrado", () => Effect.succeed(Option.none<Contenido>())),
      ),
    );
    return contenidos.filter(Option.isSome).map((contenido) => contenido.value);
  });

  /**
   * Totals of the given servers, or null with fewer than `MINIMO_PERSONAS_ENTIDAD` of them, so
   * nobody can be singled out. Never per person.
   */
  const totales = (servidores: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      if (servidores.length < MINIMO_PERSONAS_ENTIDAD) {
        return null;
      }
      const ids = sql.in(servidores);
      const [fila] = yield* sql`
        SELECT
          (SELECT count(DISTINCT cuidador_id)::int FROM catalogo.avance_recibido
           WHERE cuidador_id::text IN ${ids} AND recibido_en > now() - interval '30 days') AS activos,
          (SELECT count(*)::int FROM catalogo.progreso_contenido
           WHERE cuidador_id::text IN ${ids} AND estado = 'completado') AS completados,
          (SELECT count(*)::int FROM catalogo.inscripcion
           WHERE cuidador_id::text IN ${ids} AND estado = 'asistio') AS asistencias,
          (SELECT count(*)::int FROM catalogo.insignia_obtenida
           WHERE cuidador_id::text IN ${ids}) AS insignias`;
      const cifras = yield* Schema.decodeUnknownEffect(FilaTotales)(fila);
      const porTema = yield* sql<{ readonly tema: string; readonly hechas: number }>`
        SELECT c.tema_codigo AS tema,
               count(p.contenido_id) FILTER (
                 WHERE p.cuidador_id::text IN ${ids} AND p.estado = 'completado')::int AS hechas
        FROM catalogo.contenido_lider l
        JOIN catalogo.contenido c ON c.id = l.contenido_id AND c.estado = 'publicado'
        LEFT JOIN catalogo.progreso_contenido p ON p.contenido_id = c.id
        GROUP BY c.tema_codigo
        ORDER BY hechas, c.tema_codigo`;
      return new TotalesEntidad({
        activosUltimos30Dias: cifras.activos,
        contenidosCompletados: cifras.completados,
        asistencias: cifras.asistencias,
        insignias: cifras.insignias,
        temasPorReforzar: porTema.slice(0, 3).map((item) => item.tema),
      });
    });

  return {
    entidades,
    entidad,
    miembros,
    entidadDe,
    asignar,
    habilitados,
    habilitar,
    contenidosParaLider,
    totales,
  };
});

export class LiderServicio extends Context.Service<
  LiderServicio,
  Effect.Success<typeof crearLider>
>()("@govtech/catalogo/LiderServicio") {}

export const LiderServicioLive = Layer.effect(LiderServicio, crearLider);
