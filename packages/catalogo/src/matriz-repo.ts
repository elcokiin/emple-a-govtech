import { Competencia, EjeConTemas } from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import type { SqlError } from "effect/sql/SqlError";

const FilaArbol = Schema.Struct({ eje: EjeConTemas });
const FilaCompetencia = Schema.Struct({ codigo: Competencia.fields.codigo, nombre: Schema.String });

/** Read access to the yearly matrix and the competencies. */
export class MatrizRepo extends Context.Service<
  MatrizRepo,
  {
    /** Axes → topics → subtopics by cycle, in matrix order. */
    readonly listarArbol: Effect.Effect<ReadonlyArray<EjeConTemas>, SqlError | Schema.SchemaError>;
    readonly listarCompetencias: Effect.Effect<
      ReadonlyArray<Competencia>,
      SqlError | Schema.SchemaError
    >;
  }
>()("@govtech/catalogo/MatrizRepo") {}

export const MatrizRepoLive = Layer.effect(
  MatrizRepo,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const listarArbol = Effect.gen(function* () {
      const filas = yield* sql`
        SELECT jsonb_build_object(
          'codigo', e.codigo,
          'nombre', e.nombre,
          'orden', e.orden,
          'temas', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'codigo', t.codigo,
              'eje', t.eje_codigo,
              'nombre', t.nombre,
              'poblacionObjetivo', t.poblacion_objetivo,
              'modalidades', to_jsonb(t.modalidades),
              'anioMatriz', t.anio_matriz,
              'subtemas', COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                  'id', s.id, 'tema', s.tema_codigo, 'ciclo', s.ciclo, 'nombre', s.nombre
                ) ORDER BY s.ciclo, s.nombre)
                FROM catalogo.subtema s WHERE s.tema_codigo = t.codigo
              ), '[]'::jsonb)
            ) ORDER BY t.codigo)
            FROM catalogo.tema_especifico t WHERE t.eje_codigo = e.codigo
          ), '[]'::jsonb)
        ) AS eje
        FROM catalogo.eje_tematico e
        ORDER BY e.orden`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaArbol))(filas);
      return decodificadas.map((fila) => fila.eje);
    });

    const listarCompetencias = Effect.gen(function* () {
      const filas = yield* sql`SELECT codigo, nombre FROM catalogo.competencia ORDER BY codigo`;
      const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaCompetencia))(filas);
      return decodificadas.map((fila) => new Competencia(fila));
    });

    return MatrizRepo.of({ listarArbol, listarCompetencias });
  }),
);
