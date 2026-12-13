import { RolNoAutorizado, Sensacion, type UsuarioCatalogo } from "@govtech/domain/catalogo";
import {
  AnalisisSentimientoCatarsis,
  AsignacionTelefono,
  type CanalInteraccionWhatsapp,
  CatarsisBorrada,
  CatarsisMia,
  EstadoConsentimientoCatarsis,
  MINIMO_PARA_SENTIMIENTOS,
  NivelSatisfaccionCatarsis,
  OrigenAnalisisSentimiento,
  type RegistroCatarsis,
  ResumenSentimientosCatarsis,
  ResumenSentimientosEntidad,
  SentimientoCatarsis,
  TTL_PENDIENTE_CATARSIS_MS,
  TelefonoYaVinculado,
  type TipoAudioWhatsapp,
  VinculoTelefonoUsuario,
  construirRegistroCatarsis,
} from "@govtech/domain/catarsis";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

const INSTANTE = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;
const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

const EQUIPO = ["autor", "revisor"] as const;
const verificarEquipo = (usuario: UsuarioCatalogo) =>
  usuario.roles.some((rol) => EQUIPO.some((equipo) => equipo === rol))
    ? Effect.void
    : Effect.fail(new RolNoAutorizado({ rolRequerido: "autor" }));

const FilaCatarsis = Schema.Struct({
  id: Schema.String,
  mensajeWhatsappId: Schema.NullOr(Schema.String),
  identidadWhatsapp: Schema.String,
  telefono: Schema.NullOr(Schema.String),
  cuidadorId: Schema.NullOr(Schema.String),
  entidadCodigo: Schema.NullOr(Schema.String),
  transcripcion: Schema.String,
  datosOcultos: Schema.Number,
  estadoConsentimiento: EstadoConsentimientoCatarsis,
  sentimiento: Schema.NullOr(SentimientoCatarsis),
  sensacion: Schema.NullOr(Sensacion),
  satisfaccion: Schema.NullOr(NivelSatisfaccionCatarsis),
  puntajeSatisfaccion: Schema.NullOr(Schema.Number),
  confianza: Schema.NullOr(Schema.Number),
  requiereApoyo: Schema.Boolean,
  origenAnalisis: Schema.NullOr(OrigenAnalisisSentimiento),
  modeloAnalisis: Schema.NullOr(Schema.String),
  esDemo: Schema.Boolean,
  recibidoEn: Schema.String,
  consentidoEn: Schema.NullOr(Schema.String),
});

type FilaCatarsis = typeof FilaCatarsis.Type;

function analisisDeFila(fila: FilaCatarsis): AnalisisSentimientoCatarsis | null {
  if (
    fila.sentimiento === null ||
    fila.sensacion === null ||
    fila.satisfaccion === null ||
    fila.puntajeSatisfaccion === null ||
    fila.confianza === null ||
    fila.origenAnalisis === null
  ) {
    return null;
  }
  const base = {
    sentimiento: fila.sentimiento,
    sensacion: fila.sensacion,
    satisfaccion: fila.satisfaccion,
    puntajeSatisfaccion: Math.round(fila.puntajeSatisfaccion),
    confianza: fila.confianza,
    requiereApoyo: fila.requiereApoyo,
    origen: fila.origenAnalisis,
  };
  return fila.modeloAnalisis === null
    ? new AnalisisSentimientoCatarsis(base)
    : new AnalisisSentimientoCatarsis({ ...base, modelo: fila.modeloAnalisis });
}

function registroDeFila(fila: FilaCatarsis): RegistroCatarsis {
  return construirRegistroCatarsis({
    id: fila.id,
    mensajeWhatsappId: fila.mensajeWhatsappId,
    identidadWhatsapp: fila.identidadWhatsapp,
    telefono: fila.telefono,
    cuidadorId: fila.cuidadorId,
    entidadCodigo: fila.entidadCodigo,
    transcripcion: fila.transcripcion,
    datosOcultos: fila.datosOcultos,
    estadoConsentimiento: fila.estadoConsentimiento,
    analisis: analisisDeFila(fila),
    recibidoEn: fila.recibidoEn,
    consentidoEn: fila.consentidoEn,
    esDemo: fila.esDemo,
  });
}

function miaDeFila(fila: FilaCatarsis): CatarsisMia {
  return new CatarsisMia({
    id: fila.id,
    transcripcion: fila.transcripcion,
    estadoConsentimiento: fila.estadoConsentimiento,
    analisis: analisisDeFila(fila),
    recibidoEn: fila.recibidoEn,
    consentidoEn: fila.consentidoEn,
  });
}

const COLUMNAS_CATARSIS = `
  id::text AS id,
  mensaje_whatsapp_id,
  identidad_whatsapp,
  telefono,
  cuidador_id,
  entidad_codigo,
  transcripcion,
  datos_ocultos,
  estado_consentimiento,
  sentimiento,
  sensacion,
  satisfaccion,
  puntaje_satisfaccion,
  confianza,
  requiere_apoyo,
  origen_analisis,
  modelo_analisis,
  es_demo,
  to_char(recibido_en AT TIME ZONE 'UTC', ${INSTANTE}) AS recibido_en,
  CASE WHEN consentido_en IS NULL THEN NULL
       ELSE to_char(consentido_en AT TIME ZONE 'UTC', ${INSTANTE}) END AS consentido_en
`;

export interface EntradaGuardarCatarsis {
  readonly mensajeWhatsappId?: string | undefined;
  readonly identidadWhatsapp: string;
  readonly telefono?: string | undefined;
  readonly transcripcion: string;
  readonly datosOcultos: number;
}

export interface EntradaInteraccionWhatsapp {
  readonly mensajeWhatsappId?: string | undefined;
  readonly identidadWhatsapp: string;
  readonly telefono?: string | undefined;
  readonly canal: CanalInteraccionWhatsapp;
  readonly tipoInteraccion: TipoAudioWhatsapp;
  readonly mensajeSeguro: string;
  readonly respuestaAsistente?: string | undefined;
  readonly datosOcultos: number;
  readonly rutaJev?: string | undefined;
  readonly fuentesJev?: ReadonlyArray<string> | undefined;
  readonly confianzaClasificacion?: number | undefined;
  readonly origenClasificacion?: OrigenAnalisisSentimiento | undefined;
  readonly modeloClasificacion?: string | undefined;
}

const FilaTotales = Schema.Struct({
  totalRecibidas: Schema.Number,
  totalAutorizadas: Schema.Number,
  totalPendientes: Schema.Number,
  totalRechazadas: Schema.Number,
  totalVinculadasServidor: Schema.Number,
  satisfaccionPromedio: Schema.NullOr(Schema.Number),
  requierenApoyo: Schema.Number,
  incluyeDatosDemo: Schema.Boolean,
});

const FilaSentimiento = Schema.Struct({
  sentimiento: SentimientoCatarsis,
  cantidad: Schema.Number,
});

const FilaSensacion = Schema.Struct({
  sensacion: Sensacion,
  cantidad: Schema.Number,
});

const FilaSatisfaccion = Schema.Struct({
  nivel: NivelSatisfaccionCatarsis,
  cantidad: Schema.Number,
});

const FilaEntidadResumen = Schema.Struct({
  entidadCodigo: Schema.String,
  entidadNombre: Schema.String,
  totalAutorizadas: Schema.Number,
  satisfaccionPromedio: Schema.NullOr(Schema.Number),
});

const FilaEntidadSentimiento = Schema.Struct({
  entidadCodigo: Schema.String,
  sentimiento: SentimientoCatarsis,
  cantidad: Schema.Number,
});

/**
 * PostgreSQL-backed service for WhatsApp voice catharsis transcripts, phone-to-user linking
 * (connecting incoming numbers to the `servidor` and their entity/supervisor), private user
 * management, and strictly aggregated sentiment analytics for trainers and administrators.
 */
export const crearCatarsis = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const resolverServidorPorTelefono = (telefono: string | undefined, identidadWhatsapp: string) =>
    Effect.gen(function* () {
      const filas =
        telefono !== undefined
          ? yield* sql<{ readonly usuarioId: string; readonly entidadCodigo: string | null }>`
              SELECT t.usuario_id, m.entidad_codigo
              FROM catalogo.telefono_usuario t
              LEFT JOIN catalogo.miembro_entidad m ON m.usuario_id = t.usuario_id
              WHERE t.telefono = ${telefono}
              LIMIT 1`
          : yield* sql<{ readonly usuarioId: string; readonly entidadCodigo: string | null }>`
              SELECT t.usuario_id, m.entidad_codigo
              FROM catalogo.telefono_usuario t
              LEFT JOIN catalogo.miembro_entidad m ON m.usuario_id = t.usuario_id
              WHERE t.bsuid = ${identidadWhatsapp}
              LIMIT 1`;
      const [encontrado] = filas;
      return encontrado ?? null;
    });

  const obtenerPorId = (id: string) =>
    Effect.gen(function* () {
      if (!ES_UUID.test(id)) {
        return Option.none<RegistroCatarsis>();
      }
      const filas = yield* sql`
        SELECT ${sql.literal(COLUMNAS_CATARSIS)}
        FROM catalogo.catarsis
        WHERE id = ${id}::uuid
        LIMIT 1`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaCatarsis))(filas);
      const [primera] = decodificadas;
      return primera === undefined
        ? Option.none<RegistroCatarsis>()
        : Option.some(registroDeFila(primera));
    });

  /** Purges unanswered pending transcripts older than 24h (Ley 1581 de 2012). */
  const depurarPendientesExpiradas = (ahoraMs: number = Date.now()) =>
    Effect.gen(function* () {
      const limiteIso = new Date(ahoraMs - TTL_PENDIENTE_CATARSIS_MS).toISOString();
      const borradas = yield* sql<{ readonly id: string }>`
        DELETE FROM catalogo.catarsis
        WHERE estado_consentimiento = 'pendiente'
          AND es_demo = false
          AND recibido_en < ${limiteIso}::timestamptz
        RETURNING id::text AS id`;
      return borradas.length;
    });

  const guardarPendiente = (entrada: EntradaGuardarCatarsis) =>
    Effect.gen(function* () {
      yield* depurarPendientesExpiradas();
      if (entrada.mensajeWhatsappId !== undefined) {
        const existentes = yield* sql`
          SELECT ${sql.literal(COLUMNAS_CATARSIS)}
          FROM catalogo.catarsis
          WHERE mensaje_whatsapp_id = ${entrada.mensajeWhatsappId}
          LIMIT 1`;
        const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaCatarsis))(
          existentes,
        );
        if (decodificadas[0] !== undefined) {
          return { registro: registroDeFila(decodificadas[0]), creado: false };
        }
      }

      const vinculo = yield* resolverServidorPorTelefono(
        entrada.telefono,
        entrada.identidadWhatsapp,
      );
      const id = crypto.randomUUID();
      const recibidoEn = new Date().toISOString();

      yield* sql`
        INSERT INTO catalogo.catarsis (
          id, mensaje_whatsapp_id, identidad_whatsapp, telefono,
          cuidador_id, entidad_codigo, transcripcion, datos_ocultos,
          estado_consentimiento, recibido_en
        )
        VALUES (
          ${id}::uuid,
          ${entrada.mensajeWhatsappId ?? null},
          ${entrada.identidadWhatsapp},
          ${entrada.telefono ?? null},
          ${vinculo?.usuarioId ?? null},
          ${vinculo?.entidadCodigo ?? null},
          ${entrada.transcripcion},
          ${entrada.datosOcultos},
          'pendiente',
          ${recibidoEn}
        )`;

      const registro = construirRegistroCatarsis({
        id,
        mensajeWhatsappId: entrada.mensajeWhatsappId,
        identidadWhatsapp: entrada.identidadWhatsapp,
        telefono: entrada.telefono,
        cuidadorId: vinculo?.usuarioId ?? null,
        entidadCodigo: vinculo?.entidadCodigo ?? null,
        transcripcion: entrada.transcripcion,
        datosOcultos: entrada.datosOcultos,
        estadoConsentimiento: "pendiente",
        analisis: null,
        recibidoEn,
        consentidoEn: null,
      });
      return { registro, creado: true };
    });

  const obtenerPendiente = (identidadWhatsapp: string) =>
    Effect.gen(function* () {
      yield* depurarPendientesExpiradas();
      const filas = yield* sql`
        SELECT ${sql.literal(COLUMNAS_CATARSIS)}
        FROM catalogo.catarsis
        WHERE identidad_whatsapp = ${identidadWhatsapp}
          AND estado_consentimiento = 'pendiente'
        ORDER BY recibido_en DESC
        LIMIT 1`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaCatarsis))(filas);
      const [primera] = decodificadas;
      return primera === undefined
        ? Option.none<RegistroCatarsis>()
        : Option.some(registroDeFila(primera));
    });

  const tieneConsentimientoAutorizado = (identidadWhatsapp: string, telefono?: string) =>
    Effect.gen(function* () {
      const filas =
        telefono !== undefined
          ? yield* sql<{ readonly autorizado: boolean }>`
              SELECT autorizado
              FROM catalogo.catarsis_consentimiento
              WHERE (identidad_whatsapp = ${identidadWhatsapp} OR telefono = ${telefono})
                AND autorizado = true
              LIMIT 1`
          : yield* sql<{ readonly autorizado: boolean }>`
              SELECT autorizado
              FROM catalogo.catarsis_consentimiento
              WHERE identidad_whatsapp = ${identidadWhatsapp}
                AND autorizado = true
              LIMIT 1`;
      return filas.length > 0;
    });

  const registrarConsentimiento = (
    identidadWhatsapp: string,
    telefono: string | undefined,
    autorizado: boolean,
  ) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO catalogo.catarsis_consentimiento (
          identidad_whatsapp, telefono, autorizado, actualizado_en
        )
        VALUES (${identidadWhatsapp}, ${telefono ?? null}, ${autorizado}, now())
        ON CONFLICT (identidad_whatsapp) DO UPDATE SET
          telefono = COALESCE(EXCLUDED.telefono, catalogo.catarsis_consentimiento.telefono),
          autorizado = EXCLUDED.autorizado,
          actualizado_en = now()`;
    });

  const registrarInteraccionWhatsapp = (entrada: EntradaInteraccionWhatsapp) =>
    Effect.gen(function* () {
      if (entrada.mensajeWhatsappId !== undefined) {
        const existentes = yield* sql<{ readonly id: string }>`
          SELECT id::text AS id
          FROM catalogo.interaccion_whatsapp
          WHERE mensaje_whatsapp_id = ${entrada.mensajeWhatsappId}
          LIMIT 1`;
        const existente = existentes[0];
        if (existente !== undefined) {
          return { id: existente.id, creado: false };
        }
      }

      const vinculo = yield* resolverServidorPorTelefono(
        entrada.telefono,
        entrada.identidadWhatsapp,
      );
      const id = crypto.randomUUID();
      const recibidoEn = new Date().toISOString();
      const fuentesJson = JSON.stringify(entrada.fuentesJev ?? []);

      yield* sql`
        INSERT INTO catalogo.interaccion_whatsapp (
          id, mensaje_whatsapp_id, identidad_whatsapp, telefono,
          cuidador_id, entidad_codigo, canal, tipo_interaccion,
          mensaje_seguro, respuesta_asistente, datos_ocultos,
          ruta_jev, fuentes_jev, confianza_clasificacion,
          origen_clasificacion, modelo_clasificacion, recibido_en
        )
        VALUES (
          ${id}::uuid,
          ${entrada.mensajeWhatsappId ?? null},
          ${entrada.identidadWhatsapp},
          ${entrada.telefono ?? null},
          ${vinculo?.usuarioId ?? null},
          ${vinculo?.entidadCodigo ?? null},
          ${entrada.canal},
          ${entrada.tipoInteraccion},
          ${entrada.mensajeSeguro},
          ${entrada.respuestaAsistente ?? null},
          ${Math.max(0, Math.round(entrada.datosOcultos))},
          ${entrada.rutaJev ?? null},
          ${fuentesJson}::jsonb,
          ${entrada.confianzaClasificacion ?? null},
          ${entrada.origenClasificacion ?? null},
          ${entrada.modeloClasificacion ?? null},
          ${recibidoEn}
        )`;

      return { id, creado: true };
    });

  const autorizar = (id: string, analisis: AnalisisSentimientoCatarsis) =>
    sql.withTransaction(
      Effect.gen(function* () {
        if (!ES_UUID.test(id)) {
          return Option.none<RegistroCatarsis>();
        }
        const consentidoEn = new Date().toISOString();
        const transicionadas = yield* sql<{ readonly id: string }>`
          UPDATE catalogo.catarsis
          SET estado_consentimiento = 'autorizado',
              sentimiento = ${analisis.sentimiento},
              sensacion = ${analisis.sensacion},
              satisfaccion = ${analisis.satisfaccion},
              puntaje_satisfaccion = ${analisis.puntajeSatisfaccion},
              confianza = ${analisis.confianza},
              requiere_apoyo = ${analisis.requiereApoyo},
              origen_analisis = ${analisis.origen},
              modelo_analisis = ${analisis.modelo ?? null},
              consentido_en = ${consentidoEn}
          WHERE id = ${id}::uuid
            AND estado_consentimiento = 'pendiente'
          RETURNING id::text AS id`;

        const actualizada = yield* obtenerPorId(id);
        if (transicionadas.length > 0 && Option.isSome(actualizada)) {
          yield* registrarConsentimiento(
            actualizada.value.identidadWhatsapp,
            actualizada.value.telefono,
            true,
          );
        }
        if (
          transicionadas.length > 0 &&
          Option.isSome(actualizada) &&
          actualizada.value.cuidadorId !== null &&
          ES_UUID.test(actualizada.value.cuidadorId)
        ) {
          // Feeds Catarsis's aggregated feeling counter once without ever copying the private transcript.
          const entradaSensacion = {
            tipo: "sensacion",
            sensacion: analisis.sensacion,
            sobre: "atencion_real",
            comentario: "",
          };
          yield* sql`
            INSERT INTO catalogo.catarsis_entrada (id, cuidador_id, tipo, entrada, recibido_en)
            VALUES (${crypto.randomUUID()}::uuid, ${actualizada.value.cuidadorId}::uuid, 'sensacion', ${JSON.stringify(entradaSensacion)}::jsonb, ${consentidoEn})`;
        }

        return actualizada;
      }),
    );

  const rechazar = (id: string) =>
    Effect.gen(function* () {
      if (!ES_UUID.test(id)) {
        return Option.none<RegistroCatarsis>();
      }
      const consentidoEn = new Date().toISOString();
      yield* sql`
        UPDATE catalogo.catarsis
        SET estado_consentimiento = 'rechazado',
            sentimiento = NULL,
            sensacion = NULL,
            satisfaccion = NULL,
            puntaje_satisfaccion = NULL,
            confianza = NULL,
            requiere_apoyo = false,
            origen_analisis = NULL,
            modelo_analisis = NULL,
            consentido_en = ${consentidoEn}
        WHERE id = ${id}::uuid
          AND estado_consentimiento = 'pendiente'`;
      return yield* obtenerPorId(id);
    });

  const vincularTelefono = (
    usuarioId: string,
    telefono: string | null,
    opciones?: { readonly permitirReasignar?: boolean },
  ) =>
    sql.withTransaction(
      Effect.gen(function* () {
        if (telefono === null) {
          yield* sql`DELETE FROM catalogo.telefono_usuario WHERE usuario_id = ${usuarioId}`;
          return new AsignacionTelefono({ telefono: null });
        }

        const duenoActual = yield* sql<{ readonly usuarioId: string }>`
          SELECT usuario_id
          FROM catalogo.telefono_usuario
          WHERE telefono = ${telefono} AND usuario_id <> ${usuarioId}
          LIMIT 1`;

        if (duenoActual.length > 0) {
          if (opciones?.permitirReasignar !== true) {
            return yield* Effect.fail(
              new TelefonoYaVinculado({
                motivo:
                  "Ese número de WhatsApp ya está vinculado a otra cuenta. Si cambiaste de línea, pide ayuda al administrador.",
              }),
            );
          }
          // Admin reassignment moves the phone number to the new user cleanly.
          yield* sql`DELETE FROM catalogo.telefono_usuario WHERE telefono = ${telefono} AND usuario_id <> ${usuarioId}`;
        }

        yield* sql`
          INSERT INTO catalogo.telefono_usuario (usuario_id, telefono, actualizado_en)
          VALUES (${usuarioId}, ${telefono}, now())
          ON CONFLICT (usuario_id) DO UPDATE SET
            telefono = EXCLUDED.telefono,
            actualizado_en = now()`;

        const entidades = yield* sql<{ readonly entidadCodigo: string }>`
          SELECT entidad_codigo FROM catalogo.miembro_entidad WHERE usuario_id = ${usuarioId} LIMIT 1`;
        const entidadCodigo = entidades[0]?.entidadCodigo ?? null;

        // Backfill previous unlinked voice catharses and WhatsApp interactions sent from this phone number.
        yield* sql`
          UPDATE catalogo.catarsis
          SET cuidador_id = ${usuarioId},
              entidad_codigo = COALESCE(entidad_codigo, ${entidadCodigo})
          WHERE telefono = ${telefono}
            AND cuidador_id IS NULL`;

        yield* sql`
          UPDATE catalogo.interaccion_whatsapp
          SET cuidador_id = ${usuarioId},
              entidad_codigo = COALESCE(entidad_codigo, ${entidadCodigo})
          WHERE telefono = ${telefono}
            AND cuidador_id IS NULL`;

        return new AsignacionTelefono({ telefono });
      }),
    );

  const telefonoDe = (usuarioId: string) =>
    Effect.gen(function* () {
      const filas = yield* sql<{ readonly telefono: string }>`
        SELECT telefono FROM catalogo.telefono_usuario WHERE usuario_id = ${usuarioId} LIMIT 1`;
      return new AsignacionTelefono({ telefono: filas[0]?.telefono ?? null });
    });

  const listarTelefonos = (usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* verificarEquipo(usuario);
      const filas = yield* sql`
        SELECT usuario_id,
               telefono,
               to_char(actualizado_en AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS actualizado_en
        FROM catalogo.telefono_usuario
        ORDER BY actualizado_en DESC`;
      return yield* Schema.decodeUnknownEffect(Schema.Array(VinculoTelefonoUsuario))(filas);
    });

  const misCatarsis = (usuarioId: string) =>
    Effect.gen(function* () {
      yield* depurarPendientesExpiradas();
      const filas = yield* sql`
        SELECT ${sql.literal(COLUMNAS_CATARSIS)}
        FROM catalogo.catarsis
        WHERE cuidador_id = ${usuarioId}
        ORDER BY recibido_en DESC`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaCatarsis))(filas);
      return decodificadas.map(miaDeFila);
    });

  const borrarMia = (usuarioId: string, id: string) =>
    Effect.gen(function* () {
      if (!ES_UUID.test(id)) {
        return new CatarsisBorrada({ borrada: false });
      }
      const borradas = yield* sql<{ readonly id: string }>`
        DELETE FROM catalogo.catarsis
        WHERE id = ${id}::uuid AND cuidador_id = ${usuarioId}
        RETURNING id::text AS id`;
      return new CatarsisBorrada({ borrada: borradas.length > 0 });
    });

  /**
   * Aggregated sentiment & satisfaction summary for trainers and administrators.
   * Never returns transcripts, phone numbers, or individual user identities (rule 1),
   * and gates detailed distributions on `MINIMO_PARA_SENTIMIENTOS` (5 authorized entries).
   */
  const resumenSentimientos = (usuario: UsuarioCatalogo) =>
    Effect.gen(function* () {
      yield* verificarEquipo(usuario);
      yield* depurarPendientesExpiradas();

      const filasTotales = yield* sql`
        SELECT
          count(*)::int AS total_recibidas,
          count(*) FILTER (WHERE estado_consentimiento = 'autorizado')::int AS total_autorizadas,
          count(*) FILTER (WHERE estado_consentimiento = 'pendiente')::int AS total_pendientes,
          count(*) FILTER (WHERE estado_consentimiento = 'rechazado')::int AS total_rechazadas,
          count(*) FILTER (WHERE cuidador_id IS NOT NULL)::int AS total_vinculadas_servidor,
          ROUND(AVG(puntaje_satisfaccion) FILTER (WHERE estado_consentimiento = 'autorizado'))::int AS satisfaccion_promedio,
          count(*) FILTER (WHERE estado_consentimiento = 'autorizado' AND requiere_apoyo)::int AS requieren_apoyo,
          COALESCE(BOOL_OR(es_demo), false) AS incluye_datos_demo
        FROM catalogo.catarsis`;

      const [totales] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaTotales))(filasTotales);
      const base = totales ?? {
        totalRecibidas: 0,
        totalAutorizadas: 0,
        totalPendientes: 0,
        totalRechazadas: 0,
        totalVinculadasServidor: 0,
        satisfaccionPromedio: null,
        requierenApoyo: 0,
        incluyeDatosDemo: false,
      };

      const mostrarDetalle = base.totalAutorizadas >= MINIMO_PARA_SENTIMIENTOS;

      const sentimientos = mostrarDetalle
        ? yield* Schema.decodeUnknownEffect(Schema.Array(FilaSentimiento))(
            yield* sql`
              SELECT sentimiento, count(*)::int AS cantidad
              FROM catalogo.catarsis
              WHERE estado_consentimiento = 'autorizado' AND sentimiento IS NOT NULL
              GROUP BY sentimiento`,
          )
        : null;

      const sensaciones = mostrarDetalle
        ? yield* Schema.decodeUnknownEffect(Schema.Array(FilaSensacion))(
            yield* sql`
              SELECT sensacion, count(*)::int AS cantidad
              FROM catalogo.catarsis
              WHERE estado_consentimiento = 'autorizado' AND sensacion IS NOT NULL
              GROUP BY sensacion`,
          )
        : null;

      const satisfaccion = mostrarDetalle
        ? yield* Schema.decodeUnknownEffect(Schema.Array(FilaSatisfaccion))(
            yield* sql`
              SELECT satisfaccion AS nivel, count(*)::int AS cantidad
              FROM catalogo.catarsis
              WHERE estado_consentimiento = 'autorizado' AND satisfaccion IS NOT NULL
              GROUP BY satisfaccion`,
          )
        : null;

      const filasEntidades = yield* Schema.decodeUnknownEffect(Schema.Array(FilaEntidadResumen))(
        yield* sql`
          SELECT e.codigo AS entidad_codigo,
                 e.nombre AS entidad_nombre,
                 count(*)::int AS total_autorizadas,
                 ROUND(AVG(c.puntaje_satisfaccion))::int AS satisfaccion_promedio
          FROM catalogo.catarsis c
          JOIN catalogo.entidad e ON e.codigo = c.entidad_codigo
          WHERE c.estado_consentimiento = 'autorizado'
          GROUP BY e.codigo, e.nombre
          ORDER BY total_autorizadas DESC, e.nombre ASC`,
      );

      const filasEntidadSentimiento = yield* Schema.decodeUnknownEffect(
        Schema.Array(FilaEntidadSentimiento),
      )(
        yield* sql`
          SELECT entidad_codigo, sentimiento, count(*)::int AS cantidad
          FROM catalogo.catarsis
          WHERE estado_consentimiento = 'autorizado'
            AND entidad_codigo IS NOT NULL
            AND sentimiento IS NOT NULL
          GROUP BY entidad_codigo, sentimiento`,
      );

      const porEntidad = filasEntidades.map((entidad) => {
        const visible = entidad.totalAutorizadas >= MINIMO_PARA_SENTIMIENTOS;
        return new ResumenSentimientosEntidad({
          entidadCodigo: entidad.entidadCodigo,
          entidadNombre: entidad.entidadNombre,
          totalAutorizadas: Math.round(entidad.totalAutorizadas),
          visible,
          sentimientos: visible
            ? filasEntidadSentimiento
                .filter((fila) => fila.entidadCodigo === entidad.entidadCodigo)
                .map((fila) => ({
                  sentimiento: fila.sentimiento,
                  cantidad: Math.round(fila.cantidad),
                }))
            : null,
          satisfaccionPromedio:
            visible && entidad.satisfaccionPromedio !== null
              ? Math.round(entidad.satisfaccionPromedio)
              : null,
        });
      });

      return new ResumenSentimientosCatarsis({
        totalRecibidas: Math.round(base.totalRecibidas),
        totalAutorizadas: Math.round(base.totalAutorizadas),
        totalPendientes: Math.round(base.totalPendientes),
        totalRechazadas: Math.round(base.totalRechazadas),
        totalVinculadasServidor: Math.round(base.totalVinculadasServidor),
        minimoParaTotales: MINIMO_PARA_SENTIMIENTOS,
        sentimientos:
          sentimientos === null
            ? null
            : sentimientos.map((fila) => ({
                sentimiento: fila.sentimiento,
                cantidad: Math.round(fila.cantidad),
              })),
        sensaciones:
          sensaciones === null
            ? null
            : sensaciones.map((fila) => ({
                sensacion: fila.sensacion,
                cantidad: Math.round(fila.cantidad),
              })),
        satisfaccion:
          satisfaccion === null
            ? null
            : satisfaccion.map((fila) => ({
                nivel: fila.nivel,
                cantidad: Math.round(fila.cantidad),
              })),
        satisfaccionPromedio:
          mostrarDetalle && base.satisfaccionPromedio !== null
            ? Math.round(base.satisfaccionPromedio)
            : null,
        requierenApoyo: mostrarDetalle ? Math.round(base.requierenApoyo) : null,
        porEntidad,
        incluyeDatosDemo: base.incluyeDatosDemo,
      });
    });

  return {
    depurarPendientesExpiradas,
    guardarPendiente,
    obtenerPendiente,
    tieneConsentimientoAutorizado,
    registrarConsentimiento,
    registrarInteraccionWhatsapp,
    autorizar,
    rechazar,
    vincularTelefono,
    telefonoDe,
    listarTelefonos,
    misCatarsis,
    borrarMia,
    resumenSentimientos,
  };
});

export class CatarsisServicio extends Context.Service<
  CatarsisServicio,
  Effect.Success<typeof crearCatarsis>
>()("@govtech/catalogo/CatarsisServicio") {}

export const CatarsisServicioLive = Layer.effect(CatarsisServicio, crearCatarsis);
