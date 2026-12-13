import * as Cause from "effect/Cause";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { avisoError, avisoExito } from "@govtech/ui";

/** What a settled action says, in the person's language. */
export interface MensajesExit {
  readonly exito: string;
  readonly error: string;
  readonly descripcionExito?: string;
  readonly descripcionError?: string;
}

const leerMensaje = Schema.decodeUnknownOption(Schema.Struct({ mensaje: Schema.NonEmptyString }));

/**
 * Reads the readable message of a failed effect. Catalog, auth and simulator errors carry
 * `mensaje`; anything else (a network drop, a defect) falls back to the caller's sentence.
 */
export function mensajeDeCausa(causa: Cause.Cause<unknown>, respaldo: string): string {
  return Option.match(leerMensaje(Cause.squash(causa)), {
    onNone: () => respaldo,
    onSome: (error) => error.mensaje,
  });
}

/** Shows the outcome of a settled atom write: a success toast or a readable error toast. */
export function avisarExit<A, E>(exit: Exit.Exit<A, E>, mensajes: MensajesExit): void {
  if (Exit.isSuccess(exit)) {
    avisoExito(mensajes.exito, { descripcion: mensajes.descripcionExito });
  } else {
    avisoError(mensajes.error, {
      descripcion: mensajes.descripcionError ?? mensajeDeCausa(exit.cause, mensajes.error),
    });
  }
}
