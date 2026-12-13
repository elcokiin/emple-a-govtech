import { ContenidoRepoLive } from "@govtech/catalogo";
import { simuladorRoutes } from "@govtech/domain/routes";
import { SimuladorApi } from "@govtech/domain/simulador/api";
import { SimuladorLive, SimuladorServicio } from "@govtech/simulador";
import * as Effect from "effect/Effect";
import * as Headers from "effect/http/Headers";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { AuthServicio, type ServicioAuth } from "./auth.ts";

/**
 * Fallback user id when neither a Better Auth session nor `x-usuario-prueba` is sent.
 */
const USUARIO_LOCAL = "cuidador-local";

const usuarioDe = (headers: { readonly "x-usuario-prueba"?: string | undefined }): string => {
  const valor = headers["x-usuario-prueba"]?.trim() ?? "";
  return valor.length > 0 ? valor : USUARIO_LOCAL;
};

const usuarioDeCabeceras = (headers: Headers.Headers): string =>
  usuarioDe({
    "x-usuario-prueba": Option.getOrUndefined(Headers.get(headers, "x-usuario-prueba")),
  });

const resolverUsuario = (
  auth: ServicioAuth,
  headers: { readonly "x-usuario-prueba"?: string | undefined },
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const sesion = yield* auth.sesion(request.headers);
    if (Option.isSome(sesion)) {
      return sesion.value.id;
    }
    return usuarioDe(headers);
  });

/**
 * The motor declares `EvaluadorNoDisponible` for a remote evaluator, but the practice contract does
 * not expose it and the current evaluator never fails that way. Anything else stays untouched.
 */
const sinEvaluadorNoDisponible = <A, E extends { readonly _tag: string }, R>(
  efecto: Effect.Effect<A, E, R>,
) => efecto.pipe(Effect.catchTags({ EvaluadorNoDisponible: Effect.die }));

const SimuladorPracticaLive = HttpApiBuilder.group(SimuladorApi, "SimuladorPractica", (handlers) =>
  Effect.gen(function* () {
    const simulador = yield* SimuladorServicio;
    const auth = yield* AuthServicio;
    return handlers
      .handle("casos", ({ query }) => simulador.listarCasos(query))
      .handle("listarIntentos", ({ headers }) =>
        Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
          simulador.listarIntentos(usuario),
        ),
      )
      .handle("iniciar", ({ headers, payload }) =>
        sinEvaluadorNoDisponible(
          Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
            simulador.iniciar(usuario, payload),
          ),
        ),
      )
      .handle("obtenerIntento", ({ headers, params }) =>
        Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
          simulador.obtenerIntento(usuario, params.id),
        ),
      )
      .handle("turno", ({ headers, params, payload }) =>
        sinEvaluadorNoDisponible(
          Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
            simulador.turno(usuario, params.id, payload),
          ),
        ),
      )
      .handle("terminar", ({ headers, params }) =>
        Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
          simulador.terminar(usuario, params.id),
        ),
      );
  }),
);

const SimuladorVozLive = HttpApiBuilder.group(SimuladorApi, "SimuladorVoz", (handlers) =>
  Effect.gen(function* () {
    const simulador = yield* SimuladorServicio;
    const auth = yield* AuthServicio;
    return handlers
      .handle("sesionVoz", ({ headers, query }) =>
        Effect.flatMap(resolverUsuario(auth, headers), (usuario) =>
          simulador.sesionVoz(usuario, query),
        ),
      )
      .handle("transcribirVoz", ({ payload }) => simulador.transcribirVoz(payload));
  }),
);

/**
 * `GET /api/simulador/voz/audio/:id` is binary, so it lives outside the JSON API: the contract of
 * `SimuladorApi` only describes JSON bodies. The audio is private to the person who spoke, so
 * someone else's id answers 403 and an expired one answers 404.
 */
const RutaAudioLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const simulador = yield* SimuladorServicio;
    const auth = yield* AuthServicio;
    yield* router.add("GET", `${simuladorRoutes.vozAudio}/:id`, (request) =>
      Effect.gen(function* () {
        const params = yield* HttpRouter.params;
        const id = params["id"] ?? "";
        const sesion = yield* auth.sesion(request.headers);
        const usuario = Option.isSome(sesion)
          ? sesion.value.id
          : usuarioDeCabeceras(request.headers);
        return yield* simulador.obtenerAudio(usuario, id).pipe(
          Effect.map(({ audio, mimeType }) =>
            HttpServerResponse.uint8Array(audio, {
              contentType: mimeType,
              headers: {
                "cache-control": "private, no-store",
                "x-content-type-options": "nosniff",
              },
            }),
          ),
          Effect.catchTags({
            AudioNoEncontrado: () => Effect.succeed(HttpServerResponse.empty({ status: 404 })),
            AudioAjeno: () => Effect.succeed(HttpServerResponse.empty({ status: 403 })),
          }),
        );
      }),
    );
  }),
);

const grupos = Layer.mergeAll(SimuladorPracticaLive, SimuladorVozLive);

/**
 * The simulator HTTP API: the JSON endpoints plus the binary audio route. It needs a `SqlClient`
 * for the catalog, like `CatalogoApiLive`, and the platform services of every `HttpApiBuilder`.
 * Tests pass `SimuladorMockLive` to stay offline and deterministic.
 */
export const crearSimuladorApiLive = <E, R>(capaSimulador: Layer.Layer<SimuladorServicio, E, R>) =>
  Layer.merge(HttpApiBuilder.layer(SimuladorApi).pipe(Layer.provide(grupos)), RutaAudioLive).pipe(
    Layer.provide(capaSimulador),
    Layer.provide(ContenidoRepoLive),
  );

/** Real providers when their key exists, deterministic ones otherwise. */
export const SimuladorApiLive = crearSimuladorApiLive(SimuladorLive);
