import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Scope from "effect/Scope";
import type * as SqlClient from "effect/sql/SqlClient";
import type * as SqlConnection from "effect/sql/SqlConnection";
import {
  CompiledQuery,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  type QueryResult,
  type TransactionSettings,
} from "kysely";

const crearConexionKysely = (conexion: SqlConnection.Connection): DatabaseConnection => {
  const executeQuery = async <R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> => {
    const filas = await Effect.runPromise(
      conexion.execute(compiledQuery.sql, [...compiledQuery.parameters], undefined),
    );
    return { rows: [...filas] };
  };

  return {
    executeQuery,
    async *streamQuery<R>(compiledQuery: CompiledQuery): AsyncIterableIterator<QueryResult<R>> {
      yield await executeQuery<R>(compiledQuery);
    },
  };
};

const sqlInicioTransaccion = (settings: TransactionSettings): string => {
  const partes = ["BEGIN"];
  if (settings.isolationLevel !== undefined) {
    partes.push(`ISOLATION LEVEL ${settings.isolationLevel.toUpperCase()}`);
  }
  if (settings.accessMode !== undefined) {
    partes.push(settings.accessMode.toUpperCase());
  }
  return partes.join(" ");
};

const crearDriverSqlClient = (sql: SqlClient.SqlClient): Driver => {
  const sqlCrudo = sql.withoutTransforms();
  const alcances = new Map<DatabaseConnection, Scope.Closeable>();

  return {
    init: () => Promise.resolve(),
    acquireConnection: async () => {
      const alcance = await Effect.runPromise(Scope.make());
      try {
        const conexionSql = await Effect.runPromise(sqlCrudo.reserve.pipe(Scope.provide(alcance)));
        const conexion = crearConexionKysely(conexionSql);
        alcances.set(conexion, alcance);
        return conexion;
      } catch (causa) {
        await Effect.runPromise(Scope.close(alcance, Exit.void));
        throw causa;
      }
    },
    beginTransaction: async (connection, settings) => {
      await connection.executeQuery(CompiledQuery.raw(sqlInicioTransaccion(settings)));
    },
    commitTransaction: async (connection) => {
      await connection.executeQuery(CompiledQuery.raw("COMMIT"));
    },
    rollbackTransaction: async (connection) => {
      await connection.executeQuery(CompiledQuery.raw("ROLLBACK"));
    },
    releaseConnection: async (connection) => {
      const alcance = alcances.get(connection);
      if (alcance !== undefined) {
        alcances.delete(connection);
        await Effect.runPromise(Scope.close(alcance, Exit.void));
      }
    },
    destroy: async () => {
      const pendientes = [...alcances.values()];
      alcances.clear();
      for (const alcance of pendientes) {
        await Effect.runPromise(Scope.close(alcance, Exit.void));
      }
    },
  };
};

/**
 * Builds a PostgreSQL Kysely instance backed by the application's shared Effect `SqlClient`
 * (HorizonDB in Azure or PGlite locally), bypassing `snakeToCamel` result transforms so Better Auth
 * and Kysely's schema introspector receive raw PostgreSQL column names.
 */
export const crearKyselyDesdeSqlClient = (sql: SqlClient.SqlClient): Kysely<never> => {
  const dialect: Dialect = {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => crearDriverSqlClient(sql),
    createIntrospector: (db) => new PostgresIntrospector(db),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  };

  return new Kysely<never>({ dialect });
};
