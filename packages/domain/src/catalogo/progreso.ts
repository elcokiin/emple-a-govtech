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
