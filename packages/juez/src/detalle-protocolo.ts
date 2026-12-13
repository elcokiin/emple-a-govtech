import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { protocoloPorId } from "./protocolos.ts";
import type { Punto } from "./resultado.ts";

/** What the protocol says about an improvement point; the page is set only when it quotes the Manual. */
export class DetalleProtocolo extends Schema.Class<DetalleProtocolo>("DetalleProtocolo")({
  etiqueta: Schema.String,
  texto: Schema.String,
  pagina: Schema.optional(Schema.Number),
}) {}

/**
 * Detail of the protocol behind an errorDelProtocolo or faltoLoPropio point.
 * An error that is our interpretation is labeled "Orientación" with no page: never attributed to the Manual.
 */
export function detalleDelProtocolo(punto: Punto): Option.Option<DetalleProtocolo> {
  if (punto.protocoloId === undefined) {
    return Option.none();
  }
  const protocolo = protocoloPorId(punto.protocoloId);
  if (Option.isNone(protocolo)) {
    return Option.none();
  }
  if (punto.clave === "errorDelProtocolo") {
    const { errorAEvitar, errorSalDelManual, pagina } = protocolo.value;
    if (errorSalDelManual) {
      return Option.some(
        new DetalleProtocolo({
          etiqueta: "Qué advierte el Manual",
          texto: errorAEvitar,
          pagina,
        }),
      );
    }
    return Option.some(new DetalleProtocolo({ etiqueta: "Orientación", texto: errorAEvitar }));
  }
  if (punto.clave === "faltoLoPropio") {
    return Option.some(
      new DetalleProtocolo({
        etiqueta: "Qué pide el Manual",
        texto: protocolo.value.queSePide,
        pagina: protocolo.value.pagina,
      }),
    );
  }
  return Option.none();
}
