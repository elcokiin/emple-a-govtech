import { Alerta, Contexto, Juicio } from "@govtech/juez";
import * as Schema from "effect/Schema";

/**
 * What the code knows after a practice: the judge's answers, the facts it set, the protocol of the
 * case (if any) and the alerts raised around the judge. The server turns it into the result screen.
 */
export class SolicitudResultado extends Schema.Class<SolicitudResultado>("SolicitudResultado")({
  juicio: Juicio,
  contexto: Contexto,
  /** Protocol id such as "C14"; leave it out when the case has no protocol. */
  protocoloId: Schema.optional(Schema.String),
  alertas: Schema.Array(Alerta),
}) {}

/** The protocol id is not one of the Manual's protocols. */
export class ProtocoloDesconocido extends Schema.TaggedError<ProtocoloDesconocido>()(
  "ProtocoloDesconocido",
  { protocoloId: Schema.String },
  { httpApiStatus: 422 },
) {}
