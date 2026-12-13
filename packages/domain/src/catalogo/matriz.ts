import * as Schema from "effect/Schema";
import { Id } from "./comunes.ts";

/** The three thematic axes of the 2026 DDCS matrix. */
export const CodigoEje = Schema.Literals(["TEC", "SOC", "EST"]);
export type CodigoEje = typeof CodigoEje.Type;

/** Specific topic code, e.g. `TEC-PRO` or `SOC-SER`. The matrix can change every year. */
export const CodigoTema = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[A-Z]{3}-[A-Z]{3}$/u)),
);

/** 1 Sensibilización y comprensión · 2 Uso práctico · 3 Profundización aplicada. */
export const Ciclo = Schema.Literals([1, 2, 3]);
export type Ciclo = typeof Ciclo.Type;

export const Modalidad = Schema.Literals([
  "presencial",
  "virtual_sincronica",
  "virtual_asincronica",
]);
export type Modalidad = typeof Modalidad.Type;

/** Service channel a piece of content targets. */
export const Canal = Schema.Literals(["presencial", "telefonico", "virtual", "territorial"]);
export type Canal = typeof Canal.Type;

export const POBLACION_OBJETIVO_2026 = "Servidores y colaboradores públicos del distrito";

export class EjeTematico extends Schema.Class<EjeTematico>("EjeTematico")({
  codigo: CodigoEje,
  nombre: Schema.NonEmptyString,
  orden: Schema.Int,
}) {}

/**
 * A specific topic of the yearly matrix. Content stores only its topic: the axis is read from
 * here, so the two can never disagree.
 */
export class TemaEspecifico extends Schema.Class<TemaEspecifico>("TemaEspecifico")({
  codigo: CodigoTema,
  eje: CodigoEje,
  nombre: Schema.NonEmptyString,
  poblacionObjetivo: Schema.NonEmptyString,
  modalidades: Schema.NonEmptyArray(Modalidad),
  anioMatriz: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(2026))),
}) {}

/** A subtopic of a topic for one cycle, taken from the 2026 training schedule. */
export class Subtema extends Schema.Class<Subtema>("Subtema")({
  id: Id,
  tema: CodigoTema,
  ciclo: Ciclo,
  nombre: Schema.NonEmptyString,
}) {}

/** Axis of a topic, looked up in the matrix. `undefined` when the topic is not in it. */
export const ejeDelTema = (
  tema: string,
  temas: ReadonlyArray<TemaEspecifico>,
): CodigoEje | undefined => temas.find((candidato) => candidato.codigo === tema)?.eje;

/** A topic with its subtopics, as `GET /catalogo/ejes` returns it. */
export class TemaConSubtemas extends Schema.Class<TemaConSubtemas>("TemaConSubtemas")({
  ...TemaEspecifico.fields,
  subtemas: Schema.Array(Subtema),
}) {}

/** One axis of the matrix with its topics: the tree the PWA and the console browse. */
export class EjeConTemas extends Schema.Class<EjeConTemas>("EjeConTemas")({
  ...EjeTematico.fields,
  temas: Schema.Array(TemaConSubtemas),
}) {}
