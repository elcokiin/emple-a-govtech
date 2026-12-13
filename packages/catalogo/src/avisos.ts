import { PreferenciaAvisos } from "@govtech/domain/avisos";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import type * as SqlError from "effect/sql/SqlError";

const INSTANTE = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

const FilaPreferencia = Schema.Struct({
  acepta: Schema.Boolean,
  actualizado: Schema.String,
});

export interface ServicioPreferenciasAvisos {
  readonly obtener: (
    identidad: string,
  ) => Effect.Effect<Option.Option<PreferenciaAvisos>, SqlError.SqlError | Schema.SchemaError>;
  readonly guardar: (
    identidad: string,
    preferencia: PreferenciaAvisos,
  ) => Effect.Effect<void, SqlError.SqlError>;
}

/**
 * Durable store for WhatsApp reminder preferences (`telefono` or `bsuid`), backed by PostgreSQL
 * (PGlite locally and in tests, HorizonDB in Azure).
 */
export class PreferenciasAvisosServicio extends Context.Service<
  PreferenciasAvisosServicio,
  ServicioPreferenciasAvisos
>()("@govtech/catalogo/PreferenciasAvisosServicio") {}

export const PreferenciasAvisosServicioLive = Layer.effect(
  PreferenciasAvisosServicio,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    return PreferenciasAvisosServicio.of({
      obtener: (identidad) =>
        Effect.gen(function* () {
          const filas = yield* sql`
            SELECT
              acepta,
              to_char(actualizado AT TIME ZONE 'UTC', ${sql.literal(INSTANTE)}) AS actualizado
            FROM catalogo.preferencia_avisos
            WHERE identidad = ${identidad}`;
          const [primera] = filas;
          if (primera === undefined) {
            return Option.none<PreferenciaAvisos>();
          }
          const fila = yield* Schema.decodeUnknownEffect(FilaPreferencia)(primera);
          return Option.some(
            new PreferenciaAvisos({
              acepta: fila.acepta,
              actualizado: fila.actualizado,
            }),
          );
        }),

      guardar: (identidad, preferencia) =>
        sql`
          INSERT INTO catalogo.preferencia_avisos (identidad, acepta, actualizado)
          VALUES (${identidad}, ${preferencia.acepta}, ${preferencia.actualizado}::timestamptz)
          ON CONFLICT (identidad) DO UPDATE
          SET acepta = EXCLUDED.acepta, actualizado = EXCLUDED.actualizado`.pipe(Effect.asVoid),
    });
  }),
);
