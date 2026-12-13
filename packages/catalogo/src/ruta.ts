import {
  type Actividad,
  EntradaCatarsisGuardada,
  EntradaCatarsisMia,
  InsigniaObtenida,
  MINIMO_PARA_TOTALES,
  type NuevaEntradaCatarsis,
  NuevaEntradaCatarsis as EsquemaEntradaCatarsis,
  PESOS_PIN_SUGERIDOS,
  ParadaDetalle,
  ReglaPin,
  ResumenCatarsis,
  RolNoAutorizado,
  RutaAprendizaje,
  Sensacion,
  type UsuarioCatalogo,
  armarNiveles,
  calcularAvancePin,
  calcularRacha,
  evaluarInsignias,
  ocultarDatosPersonales,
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
import { SesionesServicio } from "./sesiones.ts";

const INSTANTE = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;
/** Days are counted in Bogotá (UTC-5 all year). */
const DIA_BOGOTA = (columna: string) =>
  `to_char((${columna} AT TIME ZONE 'UTC') - interval '5 hours', 'YYYY-MM-DD')`;

/** Today in Bogotá, `YYYY-MM-DD`. */
const hoyEnBogota = (ahora: Date) =>
  new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

const FilaActividad = Schema.Struct({
  tema: Schema.String,
  ciclo: Schema.NullOr(Schema.Literals([1, 2, 3])),
  fecha: Schema.String,
  tipo: Schema.Literals(["contenido", "curso", "sesion"]),
});
const FilaDisponible = Schema.Struct({
  tema: Schema.String,
  ciclo: Schema.Number,
  cantidad: Schema.Number,
});
const FilaInsignia = Schema.Struct({ codigo: Schema.String, obtenidaEn: Schema.String });
const FilaReglaPin = Schema.Struct({ regla: ReglaPin });
const FilaEntradaCatarsis = Schema.Struct({
  id: Schema.String,
  entrada: Schema.Unknown,
  recibidoEn: Schema.String,
});

const EQUIPO = ["autor", "revisor"] as const;
const verificarEquipo = (usuario: UsuarioCatalogo) =>
  usuario.roles.some((rol) => EQUIPO.some((equipo) => equipo === rol))
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: "autor" }));

/** Hides personal data in every free-text field of an entry; returns how many were hidden. */
interface EntradaLimpia {
  readonly entrada: NuevaEntradaCatarsis;
  readonly ocultos: number;
}

const limpiar = (entrada: NuevaEntradaCatarsis): EntradaLimpia => {
  switch (entrada.tipo) {
    case "sensacion": {
      const comentario = ocultarDatosPersonales(entrada.comentario);
      return { entrada: { ...entrada, comentario: comentario.texto }, ocultos: comentario.ocultos };
    }
    case "mejora": {
      const comentario = ocultarDatosPersonales(entrada.comentario);
      return { entrada: { ...entrada, comentario: comentario.texto }, ocultos: comentario.ocultos };
    }
    case "situacion": {
      const quePaso = ocultarDatosPersonales(entrada.quePaso);
      const como = ocultarDatosPersonales(entrada.comoLaGestione);
      return {
        entrada: { ...entrada, quePaso: quePaso.texto, comoLaGestione: como.texto },
        ocultos: quePaso.ocultos + como.ocultos,
      };
    }
  }
};

/**
 * The caregiver's learning route (scope of Mi Ruta) and written "Catarsis" entries. The route is
 * computed from finished content and attended sessions; badges are stored the first time they are
 * reached and queue `InsigniaObtenida`.
 */
export const crearRuta = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const repo = yield* ContenidoRepo;
  const sesiones = yield* SesionesServicio;

  const actividades = (cuidadorId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT c.tema_codigo AS tema, c.ciclo,
               ${sql.literal(DIA_BOGOTA("p.completado_en"))} AS fecha,
               CASE WHEN c.tipo = 'curso' THEN 'curso' ELSE 'contenido' END AS tipo
        FROM catalogo.progreso_contenido p
        JOIN catalogo.contenido c ON c.id = p.contenido_id
        WHERE p.cuidador_id = ${cuidadorId} AND p.estado = 'completado'
        UNION ALL
        SELECT s.tema_codigo, NULL,
               COALESCE(${sql.literal(DIA_BOGOTA("s.inicio"))}, to_char(s.disponible_hasta, 'YYYY-MM-DD')),
               'sesion'
        FROM catalogo.inscripcion i
        JOIN catalogo.sesion s ON s.id = i.sesion_id
        WHERE i.cuidador_id = ${cuidadorId} AND i.estado = 'asistio'`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaActividad))(filas);
      return decodificadas satisfies ReadonlyArray<Actividad>;
    });

  /** Days with any practice: a progress report, finished content or an attended session. */
  const diasActivos = (cuidadorId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql<{ readonly fecha: string }>`
        SELECT ${sql.literal(DIA_BOGOTA("recibido_en"))} AS fecha
        FROM catalogo.avance_recibido WHERE cuidador_id = ${cuidadorId}
        UNION
        SELECT ${sql.literal(DIA_BOGOTA("completado_en"))}
        FROM catalogo.progreso_contenido
        WHERE cuidador_id = ${cuidadorId} AND completado_en IS NOT NULL
        UNION
        SELECT ${sql.literal(DIA_BOGOTA("i.actualizado_en"))}
        FROM catalogo.inscripcion i
        WHERE i.cuidador_id = ${cuidadorId} AND i.estado = 'asistio'`;
      return filas.map((fila) => fila.fecha);
    });

  const disponibles = Effect.gen(function* () {
    const filas = yield* sql`
      SELECT tema_codigo AS tema, ciclo, count(*)::int AS cantidad
      FROM catalogo.contenido WHERE estado = 'publicado'
      GROUP BY tema_codigo, ciclo`;
    const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaDisponible))(filas);
    return new Map(decodificadas.map((fila) => [`${fila.tema}|${fila.ciclo}`, fila.cantidad]));
  });

  const insigniasGuardadas = (cuidadorId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT codigo, to_char(obtenida_en AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS obtenida_en
        FROM catalogo.insignia_obtenida WHERE cuidador_id = ${cuidadorId}`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaInsignia))(filas);
      return new Map(decodificadas.map((fila) => [fila.codigo, fila.obtenidaEn]));
    });

  const reglaPinActual = (fecha: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT jsonb_build_object(
          'id', id, 'umbral', umbral, 'pesoSesion', peso_sesion, 'pesoMicrocurso', peso_microcurso,
          'pesoMaterial', peso_material, 'minSesionesReales', min_sesiones_reales,
          'topeMicrocursos', tope_microcursos,
          'vigenteDesde', to_char(vigente_desde, 'YYYY-MM-DD'),
          'vigenteHasta', to_char(vigente_hasta, 'YYYY-MM-DD')
        ) AS regla
        FROM catalogo.regla_pin`;
      const reglas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaReglaPin))(filas);
      return (
        reglaVigente(
          reglas.map((fila) => fila.regla),
          fecha,
        ) ?? PESOS_PIN_SUGERIDOS
      );
    });

  const ruta = (cuidadorId: string) =>
    sql.withTransaction(
      Effect.gen(function* () {
        const ahora = new Date();
        const hoy = hoyEnBogota(ahora);
        const hechas = yield* actividades(cuidadorId);
        const niveles = armarNiveles(TEMAS, yield* disponibles, hechas);
        const racha = calcularRacha(yield* diasActivos(cuidadorId), hoy);
        const reglaPin = yield* reglaPinActual(hoy);
        const pin = calcularAvancePin(
          {
            sesiones: hechas.filter((actividad) => actividad.tipo === "sesion").length,
            microcursos: hechas.filter((actividad) => actividad.tipo === "curso").length,
            materiales: hechas.filter((actividad) => actividad.tipo === "contenido").length,
          },
          reglaPin,
        );
        const insignias = evaluarInsignias(
          { niveles, actividades: hechas, mejorRacha: racha.mejor },
          yield* insigniasGuardadas(cuidadorId),
          ahora.toISOString(),
        );
        for (const insignia of insignias.filter((item) => item.nueva)) {
          yield* sql`
            INSERT INTO catalogo.insignia_obtenida (cuidador_id, codigo, obtenida_en)
            VALUES (${cuidadorId}, ${insignia.codigo}, ${ahora.toISOString()})
            ON CONFLICT DO NOTHING`;
          yield* Effect.provideService(
            encolarEvento(
              InsigniaObtenida.make({
                cuidadorId,
                insignia: insignia.codigo,
                obtenidaEn: ahora.toISOString(),
              }),
            ),
            SqlClient.SqlClient,
            sql,
          );
        }
        return new RutaAprendizaje({
          origen: "matriz",
          niveles,
          racha,
          insignias,
          siguiente:
            niveles.flatMap((nivel) => nivel.paradas).find((parada) => parada.sugerida) ?? null,
          actividades: hechas.length,
          pin,
        });
      }),
    );

  /** One stop: its published content (with what the caregiver finished) and open sessions. */
  const parada = (tema: string, ciclo: 1 | 2 | 3, cuidadorId: string) =>
    Effect.gen(function* () {
      const actual = yield* ruta(cuidadorId);
      const encontrada = actual.niveles
        .flatMap((nivel) => nivel.paradas)
        .find((item) => item.tema === tema && item.ciclo === ciclo);
      const contenidos = yield* repo.listarPublicados({ tema, ciclo });
      const completados = yield* sql<{ readonly contenidoId: string }>`
        SELECT contenido_id FROM catalogo.progreso_contenido
        WHERE cuidador_id = ${cuidadorId} AND estado = 'completado'`;
      const hechos = new Set(completados.map((fila) => fila.contenidoId));
      const abiertas = (yield* sesiones.disponibles(cuidadorId)).filter(
        (resumen) => resumen.sesion.tema === tema,
      );
      if (encontrada === undefined) {
        return yield* Effect.die(new Error(`El tema ${tema} no está en la matriz`));
      }
      return new ParadaDetalle({
        parada: encontrada,
        contenidos: contenidos.map((contenido) => ({
          contenido,
          completado: hechos.has(contenido.id),
        })),
        sesiones: abiertas,
      });
    });

  const registrarCatarsis = (cuidadorId: string, entrada: NuevaEntradaCatarsis) =>
    Effect.gen(function* () {
      const limpia = limpiar(entrada);
      const id = crypto.randomUUID();
      const recibidoEn = new Date().toISOString();
      const codificada = Schema.encodeSync(EsquemaEntradaCatarsis)(limpia.entrada);
      yield* sql`
        INSERT INTO catalogo.catarsis_entrada (id, cuidador_id, tipo, entrada, recibido_en)
        VALUES (${id}, ${cuidadorId}, ${entrada.tipo}, ${JSON.stringify(codificada)}::jsonb, ${recibidoEn})`;
      return new EntradaCatarsisGuardada({
        id,
        recibidoEn,
        datosOcultos: limpia.ocultos,
        apoyo: entrada.tipo === "sensacion" && entrada.sensacion === "necesito_hablar",
      });
    });

  const misEntradasCatarsis = (cuidadorId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql`
        SELECT id, entrada, to_char(recibido_en AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS recibido_en
        FROM catalogo.catarsis_entrada WHERE cuidador_id = ${cuidadorId}
        ORDER BY recibido_en DESC`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaEntradaCatarsis))(
        filas,
      );
      return yield* Effect.forEach(decodificadas, (fila) =>
        Effect.map(
          Schema.decodeUnknownEffect(EsquemaEntradaCatarsis)(fila.entrada),
          (entrada) =>
            new EntradaCatarsisMia({ id: fila.id, entrada, recibidoEn: fila.recibidoEn }),
        ),
      );
    });

  /** For the EHS team: never the caregiver's id, and feelings only as totals from 5 answers. */
  const resumenCatarsis = (usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* verificarEquipo(usuario);
      const conteo = yield* sql<{ readonly sensacion: string; readonly cantidad: number }>`
        SELECT entrada ->> 'sensacion' AS sensacion, count(*)::int AS cantidad
        FROM catalogo.catarsis_entrada WHERE tipo = 'sensacion'
        GROUP BY entrada ->> 'sensacion'`;
      const sensaciones = yield* Schema.decodeUnknownEffect(
        Schema.Array(Schema.Struct({ sensacion: Sensacion, cantidad: Schema.Number })),
      )(conteo);
      const total = sensaciones.reduce((suma, fila) => suma + fila.cantidad, 0);
      const mejoras = yield* sql`
        SELECT q.id, q.entrada ->> 'comentario' AS comentario,
               to_char(q.recibido_en AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS recibido_en,
               CASE WHEN c.id IS NULL THEN NULL
                    ELSE jsonb_build_object('codigo', c.codigo, 'titulo', c.titulo) END AS contenido
        FROM catalogo.catarsis_entrada q
        LEFT JOIN catalogo.contenido c ON c.id = (q.entrada ->> 'contenidoId')::uuid
        WHERE q.tipo = 'mejora'
        ORDER BY q.recibido_en DESC`;
      const situaciones = yield* sql`
        SELECT id, entrada ->> 'quePaso' AS que_paso, entrada ->> 'comoLaGestione' AS como_la_gestione,
               entrada ->> 'tema' AS tema, (entrada ->> 'autorizaCompartir')::boolean AS autoriza_compartir,
               to_char(recibido_en AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS recibido_en
        FROM catalogo.catarsis_entrada WHERE tipo = 'situacion'
        ORDER BY recibido_en DESC`;
      return yield* Schema.decodeUnknownEffect(ResumenCatarsis)({
        totalSensaciones: total,
        sensaciones: total >= MINIMO_PARA_TOTALES ? sensaciones : null,
        mejoras,
        situaciones,
      });
    });

  return { ruta, parada, registrarCatarsis, misEntradasCatarsis, resumenCatarsis };
});

export class RutaServicio extends Context.Service<RutaServicio, Effect.Success<typeof crearRuta>>()(
  "@govtech/catalogo/RutaServicio",
) {}

export const RutaServicioLive = Layer.effect(RutaServicio, crearRuta);
