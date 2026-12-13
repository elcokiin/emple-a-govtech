import { Contenido, ContenidoPublicado, type CodigoEje } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { ContenidoRepo } from "../contenido-repo.ts";
import { TEMAS } from "../maestros.ts";
import { idDeContenido, idDerivado } from "../uuid.ts";
import { ResumenCarga, SemillaContenido, SemillaInvalida } from "./esquema.ts";

/**
 * Fixed users of the seed load until the console login exists (E01). The seed author is the load
 * itself; the reviewer stands for the team member who checked the entries marked `revisado`.
 */
export const AUTOR_SEMILLA = "5e3d0c6a-0001-4c1a-8a00-000000000001";
export const REVISOR_SEMILLA = "5e3d0c6a-0002-4c1a-8a00-000000000002";

const decodificarEntrada = Schema.decodeUnknownResult(SemillaContenido);
const FilaExistente = Schema.Struct({ documento: Contenido });

/** Fields that define the content; status, people and timestamps are not compared. */
const huella = (contenido: {
  readonly titulo: string;
  readonly descripcion: string;
  readonly clasificacion: Contenido["clasificacion"];
  readonly cuerpo: Contenido["cuerpo"];
  readonly fuenteRef: string;
  readonly duracionMin: number;
  readonly horasEquivalentes: number | null;
  readonly revisarAntesDe: string | null;
}) =>
  JSON.stringify(Schema.encodeSync(Contenido.fields.clasificacion)(contenido.clasificacion)) +
  JSON.stringify(Schema.encodeSync(Contenido.fields.cuerpo)(contenido.cuerpo)) +
  JSON.stringify([
    contenido.titulo,
    contenido.descripcion,
    contenido.fuenteRef,
    contenido.duracionMin,
    contenido.horasEquivalentes,
    contenido.revisarAntesDe,
  ]);

/** Competencies sorted by code, as the database returns them. */
const normalizar = (entrada: SemillaContenido): SemillaContenido => ({
  ...entrada,
  clasificacion: {
    ...entrada.clasificacion,
    competencias: entrada.clasificacion.competencias.toSorted((a, b) =>
      a.competencia.localeCompare(b.competencia),
    ),
  },
});

const ejeDe = (tema: string): CodigoEje | undefined =>
  TEMAS.find((candidato) => candidato.codigo === tema)?.eje;

/**
 * Validates every entry, and the references between them, before writing anything. A protocol
 * referenced by a case or a card must be in the same seed.
 */
const validar = (entradas: ReadonlyArray<unknown>) => {
  const errores: Array<string> = [];
  const validas: Array<SemillaContenido> = [];
  entradas.forEach((entrada, indice) => {
    const resultado = decodificarEntrada(entrada);
    if (Result.isFailure(resultado)) {
      errores.push(`Entrada ${indice + 1}: ${resultado.failure.message}`);
      return;
    }
    validas.push(normalizar(resultado.success));
  });

  const claves = new Set<string>();
  for (const entrada of validas) {
    const clave = `${entrada.codigo} v${entrada.version}`;
    if (claves.has(clave)) {
      errores.push(`${clave} aparece dos veces`);
    }
    claves.add(clave);
    if (ejeDe(entrada.clasificacion.tema) === undefined) {
      errores.push(`${clave}: el tema ${entrada.clasificacion.tema} no está en la matriz`);
    }
  }

  const protocolos = new Set(
    validas
      .filter((entrada) => entrada.cuerpo.tipo === "protocolo")
      .map((entrada) => entrada.codigo),
  );
  for (const entrada of validas) {
    const cuerpo = entrada.cuerpo;
    const referido =
      cuerpo.tipo === "caso" || cuerpo.tipo === "tarjeta" ? cuerpo.protocoloCodigo : null;
    if (referido !== null && !protocolos.has(referido)) {
      errores.push(
        `${entrada.codigo} v${entrada.version}: el protocolo ${referido} no está en la semilla`,
      );
    }
  }

  const [primero, ...resto] = errores;
  return primero === undefined
    ? Effect.succeed(validas)
    : Effect.fail(new SemillaInvalida({ errores: [primero, ...resto] }));
};

/**
 * Loads seed entries (scope §3.6): upsert by `codigo` + `version`, and publish only what is marked
 * as reviewed. A published or retired version is never changed: to change it, raise its version.
 * Publishing retires the previous published version, records the review and queues
 * `ContenidoPublicado` in the outbox, all in one transaction.
 */
export const importarSemilla = (entradas: ReadonlyArray<unknown>) =>
  Effect.gen(function* () {
    const validas = yield* validar(entradas);
    const sql = yield* SqlClient.SqlClient;
    const repo = yield* ContenidoRepo;

    return yield* sql.withTransaction(
      Effect.gen(function* () {
        const insertados: Array<string> = [];
        const actualizados: Array<string> = [];
        const publicados: Array<string> = [];
        const sinCambios: Array<string> = [];
        const conflictos: Array<string> = [];
        const ahora = new Date().toISOString();

        for (const entrada of validas) {
          const clave = `${entrada.codigo} v${entrada.version}`;
          const id = yield* idDeContenido(entrada.codigo, entrada.version);
          const estado = entrada.revisado ? "publicado" : "revision";
          const contenido = yield* Schema.decodeUnknownEffect(Contenido)({
            ...Schema.encodeSync(SemillaContenido)(entrada),
            id,
            estado,
            autorId: AUTOR_SEMILLA,
            revisorId: entrada.revisado ? REVISOR_SEMILLA : null,
            fuenteExterna: "RUTA",
            idExterno: null,
            actualizadoEn: ahora,
          });

          const filas = yield* sql`
            SELECT documento FROM catalogo.contenido_documento WHERE id = ${id}`;
          const [existente] = yield* Schema.decodeUnknownEffect(Schema.Array(FilaExistente))(filas);

          if (existente !== undefined) {
            const previo = existente.documento;
            const igual = huella(previo) === huella(contenido);
            if (previo.estado === "publicado" || previo.estado === "retirado") {
              if (igual) {
                sinCambios.push(clave);
              } else {
                conflictos.push(
                  `${clave} ya está ${previo.estado}; para cambiarla, sube la versión`,
                );
              }
              continue;
            }
            if (igual && !entrada.revisado) {
              sinCambios.push(clave);
              continue;
            }
            yield* sql`DELETE FROM catalogo.contenido_competencia WHERE contenido_id = ${id}`;
            yield* sql`DELETE FROM catalogo.curso_leccion WHERE curso_id = ${id}`;
            yield* sql`DELETE FROM catalogo.contenido WHERE id = ${id}`;
            actualizados.push(clave);
          } else {
            insertados.push(clave);
          }

          if (entrada.revisado) {
            yield* sql`
              UPDATE catalogo.contenido SET estado = 'retirado', actualizado_en = now()
              WHERE codigo = ${entrada.codigo} AND estado = 'publicado'`;
          }
          yield* repo.insertar(contenido);

          if (entrada.revisado) {
            const revisionId = yield* idDerivado(`revision:${id}:publicar`);
            yield* sql`
              INSERT INTO catalogo.revision_contenido (id, contenido_id, version, accion, usuario_id, comentario)
              VALUES (${revisionId}, ${id}, ${entrada.version}, 'publicar', ${REVISOR_SEMILLA},
                      'Carga de semilla revisada')
              ON CONFLICT (id) DO NOTHING`;
            const evento = ContenidoPublicado.make({
              contenidoId: id,
              codigo: entrada.codigo,
              tipo: contenido.tipo,
              version: entrada.version,
              eje: ejeDe(entrada.clasificacion.tema) ?? "TEC",
              tema: entrada.clasificacion.tema,
              subtemaId: entrada.clasificacion.subtemaId,
              ciclo: entrada.clasificacion.ciclo,
              competencias: entrada.clasificacion.competencias.map((item) => item.competencia),
            });
            yield* sql`
              INSERT INTO catalogo.outbox (tipo, carga)
              VALUES (${evento._tag}, ${JSON.stringify(Schema.encodeSync(ContenidoPublicado)(evento))}::jsonb)`;
            publicados.push(clave);
          }
        }

        const [primero, ...resto] = conflictos;
        if (primero !== undefined) {
          return yield* new SemillaInvalida({ errores: [primero, ...resto] });
        }
        return new ResumenCarga({ insertados, actualizados, publicados, sinCambios });
      }),
    );
  });
