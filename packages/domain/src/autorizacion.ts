import * as Schema from "effect/Schema";

/** How the citizen gave the authorization: on the screen themselves or by signing the paper form. */
export const MedioAutorizacion = Schema.Literals(["pantalla", "formato_fisico"]);

/**
 * Proof that the citizen formally accepted the processing of their data (habeas data) before a
 * real attention is transcribed. `aceptada` can only be `true`: a refusal is not an authorization,
 * so it cannot be decoded into one. It holds no data about the citizen.
 */
export class AutorizacionTratamiento extends Schema.Class<AutorizacionTratamiento>(
  "AutorizacionTratamiento",
)({
  id: Schema.NonEmptyString,
  aceptada: Schema.Literal(true),
  versionAviso: Schema.NonEmptyString,
  medio: MedioAutorizacion,
  otorgada: Schema.NonEmptyString,
}) {}

/** Request to open the microphone on the desk PC. It cannot exist without an authorization. */
export class IniciarTranscripcion extends Schema.Class<IniciarTranscripcion>(
  "IniciarTranscripcion",
)({
  autorizacion: AutorizacionTratamiento,
}) {}
