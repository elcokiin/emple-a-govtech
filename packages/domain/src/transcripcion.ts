import * as Schema from "effect/Schema";

/** Who said a line of the practice: the public servant or the simulated citizen. */
export const Hablante = Schema.Literals(["servidor", "ciudadano"]);

/** A partial segment can still change; a final one is what the evaluator reads. */
export const EstadoSegmento = Schema.Literals(["parcial", "final"]);

/**
 * One piece of a live transcript. A partial segment is replaced by the next segment with the
 * same `id`. The audio that produced it is never part of the contract: it is discarded.
 */
export class SegmentoTranscripcion extends Schema.Class<SegmentoTranscripcion>(
  "SegmentoTranscripcion",
)({
  id: Schema.NonEmptyString,
  hablante: Hablante,
  estado: EstadoSegmento,
  texto: Schema.String,
  inicioMs: Schema.Number,
}) {}
