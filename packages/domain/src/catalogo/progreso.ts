import * as Schema from "effect/Schema";
import { Id, Instante } from "./comunes.ts";

export const EstadoProgreso = Schema.Literals(["iniciado", "completado"]);

/**
 * One progress report sent by the PWA. `clientId` is generated on the device, so syncing again
 * after being offline never counts the same progress twice.
 */
export class AvanceContenido extends Schema.Class<AvanceContenido>("AvanceContenido")({
  clientId: Id,
  contenidoId: Id,
  porcentaje: Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 100 }))),
  ultimaPosicion: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  segundosVistos: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
}) {}

/** Progress of one caregiver on one piece of content. */
export class ProgresoContenido extends Schema.Class<ProgresoContenido>("ProgresoContenido")({
  cuidadorId: Id,
  contenidoId: Id,
  porcentaje: Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 0, maximum: 100 }))),
  estado: EstadoProgreso,
  segundosVistos: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  ultimaPosicion: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))),
  completadoEn: Schema.NullOr(Instante),
}) {}

/** What a batch of progress reports did. Repeated `clientId`s are ignored, not counted twice. */
export class ResultadoAvances extends Schema.Class<ResultadoAvances>("ResultadoAvances")({
  aplicados: Schema.Int,
  repetidos: Schema.Int,
  completados: Schema.Array(Schema.String),
}) {}

/** Minimum share of a video or audio that counts as watched (scope §3.7). */
export const PORCENTAJE_COMPLETADO_REPRODUCCION = 80;

/**
 * Whether a report completes a piece of content (scope §3.7): video and audio at 80 %, slides and
 * documents at the last page or after half the estimated reading time, images and links once opened.
 * Courses complete through their lessons, and Manual content through the Reto and the simulator.
 */
export const completaContenido = (
  tipo: string,
  duracionMin: number,
  porcentaje: number,
  segundosVistos: number,
): boolean => {
  switch (tipo) {
    case "video":
    case "audio":
      return porcentaje >= PORCENTAJE_COMPLETADO_REPRODUCCION;
    case "presentacion":
    case "documento":
      return porcentaje >= 100 || (duracionMin > 0 && segundosVistos >= duracionMin * 30);
    case "imagen":
    case "enlace":
      return true;
    default:
      return porcentaje >= 100;
  }
};
