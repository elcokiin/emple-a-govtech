import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { COMPETENCIAS, EJES, REGLA_PIN_INICIAL, SUBTEMAS, TEMAS } from "./maestros-datos.ts";

export {
  ARBOL_MATRIZ_2026,
  COMPETENCIAS,
  EJES,
  REGLA_PIN_INICIAL,
  SUBTEMAS,
  TEMAS,
} from "./maestros-datos.ts";

/**
 * Loads or refreshes the master data. Safe to run again: existing rows are updated in place, and
 * the initial PIN rule is only inserted once.
 */
export const sembrarMaestros = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  yield* sql.withTransaction(
    Effect.gen(function* () {
      for (const eje of EJES) {
        yield* sql`
          INSERT INTO catalogo.eje_tematico (codigo, nombre, orden)
          VALUES (${eje.codigo}, ${eje.nombre}, ${eje.orden})
          ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, orden = EXCLUDED.orden`;
      }
      for (const item of TEMAS) {
        yield* sql`
          INSERT INTO catalogo.tema_especifico
            (codigo, eje_codigo, nombre, poblacion_objetivo, modalidades, anio_matriz)
          VALUES (${item.codigo}, ${item.eje}, ${item.nombre}, ${item.poblacionObjetivo},
                  ${item.modalidades}, ${item.anioMatriz})
          ON CONFLICT (codigo) DO UPDATE SET
            eje_codigo = EXCLUDED.eje_codigo,
            nombre = EXCLUDED.nombre,
            poblacion_objetivo = EXCLUDED.poblacion_objetivo,
            modalidades = EXCLUDED.modalidades,
            anio_matriz = EXCLUDED.anio_matriz`;
      }
      for (const item of SUBTEMAS) {
        yield* sql`
          INSERT INTO catalogo.subtema (id, tema_codigo, ciclo, nombre)
          VALUES (${item.id}, ${item.tema}, ${item.ciclo}, ${item.nombre})
          ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre`;
      }
      for (const competencia of COMPETENCIAS) {
        yield* sql`
          INSERT INTO catalogo.competencia (codigo, nombre)
          VALUES (${competencia.codigo}, ${competencia.nombre})
          ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre`;
      }
      const regla = REGLA_PIN_INICIAL;
      yield* sql`
        INSERT INTO catalogo.regla_pin
          (id, umbral, peso_sesion, peso_microcurso, peso_material, min_sesiones_reales,
           tope_microcursos, vigente_desde, vigente_hasta)
        VALUES (${regla.id}, ${regla.umbral}, ${regla.pesoSesion}, ${regla.pesoMicrocurso},
                ${regla.pesoMaterial}, ${regla.minSesionesReales}, ${regla.topeMicrocursos},
                ${regla.vigenteDesde}, ${regla.vigenteHasta})
        ON CONFLICT (id) DO NOTHING`;
    }),
  );
});
