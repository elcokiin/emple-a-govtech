import * as Result from "effect/Result";
import type { EstadoContenido } from "./contenido.ts";
import { RevisorEsAutor, TransicionNoPermitida } from "./errores.ts";
import type { AccionRevision } from "./revision.ts";

/**
 * Status reached by each action, from the status it is allowed in (scope §3.7):
 *
 * borrador → revision → publicado → retirado, with revision → borrador when the reviewer sends it
 * back. `nueva_version` starts a new draft version; the published one stays visible meanwhile.
 */
const TRANSICIONES = {
  enviar_revision: { desde: "borrador", hacia: "revision" },
  devolver: { desde: "revision", hacia: "borrador" },
  publicar: { desde: "revision", hacia: "publicado" },
  retirar: { desde: "publicado", hacia: "retirado" },
  nueva_version: { desde: "publicado", hacia: "borrador" },
} satisfies {
  readonly [Accion in AccionRevision]: {
    readonly desde: EstadoContenido;
    readonly hacia: EstadoContenido;
  };
};

/** The status after `accion`, or why the flow does not allow it. */
export const siguienteEstado = (
  estado: EstadoContenido,
  accion: AccionRevision,
): Result.Result<EstadoContenido, TransicionNoPermitida> => {
  const transicion = TRANSICIONES[accion];
  return transicion.desde === estado
    ? Result.succeed(transicion.hacia)
    : Result.fail(new TransicionNoPermitida({ estado, accion }));
};

/** Actions that only a reviewer can take. */
export const ACCIONES_DE_REVISOR: ReadonlySet<AccionRevision> = new Set([
  "devolver",
  "publicar",
  "retirar",
]);

/** A reviewer may act on anything except what they created. */
export const verificarRevisor = (
  contenido: { readonly id: string; readonly autorId: string },
  revisorId: string,
): Result.Result<void, RevisorEsAutor> =>
  contenido.autorId === revisorId
    ? Result.fail(new RevisorEsAutor({ contenidoId: contenido.id }))
    : Result.succeed(undefined);
