import {
  CasoSimulador,
  RespuestaDetalleIntento,
  RespuestaIniciarPractica,
  RespuestaTerminarPractica,
  RespuestaTurnoPractica,
  ResumenIntento,
  type SolicitudIniciarPractica,
  type SolicitudTurnoPractica,
  SesionVoz,
} from "@govtech/domain/simulador";
import { simuladorRoutes } from "@govtech/domain/routes";
import { joinUrl } from "@govtech/utils";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "";

/** The simulator API did not answer, or answered something the contract does not describe. */
export class ErrorSimulador extends Schema.TaggedError<ErrorSimulador>()("ErrorSimulador", {
  estado: Schema.Number,
  mensaje: Schema.String,
}) {}

interface PedidoSimulador {
  readonly metodo?: "GET" | "POST" | undefined;
  readonly usuario?: string | undefined;
  readonly cuerpo?: string | undefined;
}

const mensajeDe = (estado: number): string => {
  switch (estado) {
    case 0:
      return "No pudimos conectar con el simulador.";
    case 401:
      return "Tu sesión venció o no has iniciado sesión. Vuelve a entrar.";
    case 403:
      return "Tu usuario no puede practicar este caso.";
    case 404:
      return "No encontramos ese caso o esa práctica.";
    case 409:
      return "Esta práctica ya se cerró. Abre otra para seguir.";
    case 422:
      return "La práctica necesita más información para continuar.";
    default:
      return "El simulador respondió con un error.";
  }
};

const iniciar = (pedido: PedidoSimulador): RequestInit => {
  const headers = new Headers({ "content-type": "application/json" });
  if (pedido.usuario !== undefined && pedido.usuario !== "") {
    headers.set("x-usuario-prueba", pedido.usuario);
  }
  const init: RequestInit = {
    method: pedido.metodo ?? "GET",
    headers,
    credentials: "include",
  };
  if (pedido.cuerpo !== undefined) {
    init.body = pedido.cuerpo;
  }
  return init;
};

/**
 * Calls the simulator API and decodes the answer with the shared contract schema. In development
 * Vite proxies `/api` to the Bun server; in production `VITE_API_URL` points at the API.
 */
export const pedirSimulador = <A, I>(
  ruta: string,
  esquema: Schema.Codec<A, I>,
  pedido: PedidoSimulador = {},
) =>
  Effect.gen(function* () {
    const respuesta = yield* Effect.tryPromise({
      try: () => fetch(joinUrl(apiBaseUrl, ruta), iniciar(pedido)),
      catch: () => new ErrorSimulador({ estado: 0, mensaje: mensajeDe(0) }),
    });
    if (!respuesta.ok) {
      return yield* new ErrorSimulador({
        estado: respuesta.status,
        mensaje: mensajeDe(respuesta.status),
      });
    }
    const datos = yield* Effect.tryPromise({
      try: (): Promise<unknown> => respuesta.json(),
      catch: () =>
        new ErrorSimulador({ estado: respuesta.status, mensaje: "La respuesta no es válida." }),
    });
    return yield* Schema.decodeUnknownEffect(esquema)(datos).pipe(
      Effect.mapError(
        () =>
          new ErrorSimulador({ estado: respuesta.status, mensaje: "La respuesta no es válida." }),
      ),
    );
  });

/**
 * Same call, as a plain `Promise` for XState `fromPromise` actors: the practice screens run inside a
 * machine, not inside an atom, and the JSON still decodes at this boundary.
 */
export async function pedirSimuladorJson<A, I>(
  ruta: string,
  esquema: Schema.Codec<A, I>,
  pedido: PedidoSimulador = {},
): Promise<A> {
  const respuesta = await fetch(joinUrl(apiBaseUrl, ruta), iniciar(pedido)).catch(() => {
    throw new ErrorSimulador({ estado: 0, mensaje: mensajeDe(0) });
  });
  if (!respuesta.ok) {
    throw new ErrorSimulador({ estado: respuesta.status, mensaje: mensajeDe(respuesta.status) });
  }
  const datos: unknown = await respuesta.json().catch(() => {
    throw new ErrorSimulador({ estado: respuesta.status, mensaje: "La respuesta no es válida." });
  });
  return Schema.decodeUnknownPromise(esquema)(datos).catch(() => {
    throw new ErrorSimulador({ estado: respuesta.status, mensaje: "La respuesta no es válida." });
  });
}

/** Published catalog cases ready to practice, without filters. */
export const listarCasosSimulador = () =>
  pedirSimulador(simuladorRoutes.casos, Schema.Array(CasoSimulador));

/** Private practice attempts of one person, newest first. */
export const listarIntentosSimulador = (usuario: string) =>
  pedirSimulador(simuladorRoutes.practicas, Schema.Array(ResumenIntento), { usuario });

/** One attempt with its case, its conversation and the AI proposal. */
export const obtenerIntentoSimulador = (id: string, usuario: string) =>
  pedirSimulador(
    `${simuladorRoutes.practicas}/${encodeURIComponent(id)}`,
    RespuestaDetalleIntento,
    {
      usuario,
    },
  );

/** Opens an attempt and returns the case, the first citizen line and the attempt record. */
export const iniciarPractica = (solicitud: SolicitudIniciarPractica, usuario: string) =>
  pedirSimulador(simuladorRoutes.iniciar, RespuestaIniciarPractica, {
    metodo: "POST",
    usuario,
    cuerpo: JSON.stringify(solicitud),
  });

/** Sends one turn: what the servant wrote or the transcript of what they said. */
export const enviarTurnoPractica = (
  intentoId: string,
  solicitud: SolicitudTurnoPractica,
  usuario: string,
) =>
  pedirSimulador(
    `${simuladorRoutes.practicas}/${encodeURIComponent(intentoId)}/turno`,
    RespuestaTurnoPractica,
    { metodo: "POST", usuario, cuerpo: JSON.stringify(solicitud) },
  );

/** Closes the attempt and asks for the AI proposal. */
export const terminarPractica = (intentoId: string, usuario: string) =>
  pedirSimulador(
    `${simuladorRoutes.practicas}/${encodeURIComponent(intentoId)}/terminar`,
    RespuestaTerminarPractica,
    { metodo: "POST", usuario },
  );

/** Short-lived credential for the voice practice; `simulada` marks the offline mode. */
export const pedirSesionVoz = (refId: string, usuario: string) =>
  pedirSimulador(
    `${simuladorRoutes.vozSesion}?proposito=practica&refId=${encodeURIComponent(refId)}`,
    SesionVoz,
    { usuario },
  );

/** The same credential as a `Promise`, for the voice actor of the practice machine. */
export const pedirSesionVozJson = (refId: string, usuario: string): Promise<SesionVoz> =>
  pedirSimuladorJson(
    `${simuladorRoutes.vozSesion}?proposito=practica&refId=${encodeURIComponent(refId)}`,
    SesionVoz,
    { usuario },
  );

/** `iniciarPractica` as a `Promise`, for the practice machine. */
export const iniciarPracticaJson = (
  solicitud: SolicitudIniciarPractica,
  usuario: string,
): Promise<RespuestaIniciarPractica> =>
  pedirSimuladorJson(simuladorRoutes.iniciar, RespuestaIniciarPractica, {
    metodo: "POST",
    usuario,
    cuerpo: JSON.stringify(solicitud),
  });

/** `enviarTurnoPractica` as a `Promise`, for the practice machine. */
export const enviarTurnoPracticaJson = (
  intentoId: string,
  solicitud: SolicitudTurnoPractica,
  usuario: string,
): Promise<RespuestaTurnoPractica> =>
  pedirSimuladorJson(
    `${simuladorRoutes.practicas}/${encodeURIComponent(intentoId)}/turno`,
    RespuestaTurnoPractica,
    { metodo: "POST", usuario, cuerpo: JSON.stringify(solicitud) },
  );

/** `terminarPractica` as a `Promise`, for the practice machine. */
export const terminarPracticaJson = (
  intentoId: string,
  usuario: string,
): Promise<RespuestaTerminarPractica> =>
  pedirSimuladorJson(
    `${simuladorRoutes.practicas}/${encodeURIComponent(intentoId)}/terminar`,
    RespuestaTerminarPractica,
    { metodo: "POST", usuario },
  );
