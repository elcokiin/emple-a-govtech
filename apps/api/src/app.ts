import {
  AnalizadorSentimiento,
  AnalizadorSentimientoLive,
  Asistente,
  AsistenteConfig,
  AsistenteConfigLive,
  AsistenteLive,
  ModelosCopilotoLive,
  RegistroConsultasMcp,
  RegistroConsultasMcpMemoriaLive,
} from "@govtech/asistente";
import { GovtechApi } from "@govtech/domain/api";
import { RespuestaAsistente } from "@govtech/domain/asistente";
import {
  AccesoDenegado,
  AvisoEnviado,
  AvisoNoConfigurado,
  AvisoSinPermiso,
  DestinatarioInvalido,
  EstadoAviso,
  PreferenciaAvisos,
  PreferenciaNoEncontrada,
} from "@govtech/domain/avisos";
import { armarCierre, armarGuia } from "@govtech/domain/copiloto-guia";
import { Health, Hello } from "@govtech/domain/hello";
import { ProtocoloDesconocido } from "@govtech/domain/resultado";
import { armarResultado, protocoloPorId } from "@govtech/juez";
import {
  AvisosStore,
  AvisosStoreLive,
  CatarsisStore,
  CatarsisStoreMemoriaLive,
  WhatsApp,
  WhatsAppConfig,
  WhatsAppConfigLive,
  WhatsAppLive,
  procesarWebhookKapso,
} from "@govtech/whatsapp";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Etag from "effect/http/Etag";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpPlatform from "effect/http/HttpPlatform";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import { ChatCopiloto, ChatCopilotoLive } from "./copiloto-chat.ts";

const startedAt = Date.now();

const SystemLive = HttpApiBuilder.group(GovtechApi, "System", (handlers) =>
  handlers
    .handle("hello", () =>
      Effect.succeed(
        new Hello({
          message: "Hello from Effect HTTP",
          timestamp: new Date().toISOString(),
        }),
      ),
    )
    .handle("health", () =>
      Effect.succeed(
        new Health({
          status: "ok",
          uptimeSeconds: Math.round((Date.now() - startedAt) / 1_000),
        }),
      ),
    ),
);

const AvisosLive = HttpApiBuilder.group(GovtechApi, "Avisos", (handlers) =>
  handlers
    .handle("preferencia", ({ payload }) =>
      Effect.gen(function* () {
        const store = yield* AvisosStore;
        const preferencia = new PreferenciaAvisos({
          acepta: payload.acepta,
          actualizado: new Date().toISOString(),
        });
        yield* store.guardar(payload.telefono, preferencia);
        return preferencia;
      }),
    )
    .handle("estado", ({ params }) =>
      Effect.gen(function* () {
        const store = yield* AvisosStore;
        const preferencia = yield* store.obtener(params.telefono);

        if (Option.isNone(preferencia)) {
          return yield* Effect.fail(new PreferenciaNoEncontrada({ telefono: params.telefono }));
        }

        return new EstadoAviso({
          telefono: params.telefono,
          acepta: preferencia.value.acepta,
          actualizado: preferencia.value.actualizado,
        });
      }),
    )
    .handle("enviarAviso", ({ payload, request }) =>
      Effect.gen(function* () {
        const config = yield* WhatsAppConfig;
        const esperado = config.avisosToken;

        if (esperado === undefined) {
          return yield* Effect.fail(
            new AvisoNoConfigurado({ motivo: "Falta configurar AVISOS_TOKEN." }),
          );
        }
        if (request.headers["x-avisos-token"] !== esperado) {
          return yield* Effect.fail(new AccesoDenegado({ motivo: "Token de avisos inválido." }));
        }

        const store = yield* AvisosStore;
        const identidad = payload.telefono ?? payload.bsuid;

        if (identidad === undefined) {
          return yield* Effect.fail(
            new DestinatarioInvalido({ motivo: "Falta el teléfono o el BSUID de destino." }),
          );
        }

        const preferencia = yield* store.obtener(identidad);

        if (Option.isNone(preferencia) || !preferencia.value.acepta) {
          return yield* Effect.fail(new AvisoSinPermiso({ destinatario: identidad }));
        }

        const whatsapp = yield* WhatsApp;
        const id = yield* whatsapp.enviarRecordatorio(
          { telefono: payload.telefono, bsuid: payload.bsuid },
          payload.enlace,
        );
        return new AvisoEnviado({ id, destinatario: identidad });
      }),
    )
    .handleRaw("kapsoWebhook", ({ request }) =>
      Effect.gen(function* () {
        const cuerpo = yield* request.text.pipe(Effect.orDie);
        return yield* procesarWebhookKapso({
          cuerpo,
          firma: request.headers["x-webhook-signature"],
          evento: request.headers["x-webhook-event"],
        });
      }),
    ),
);

const AsistenteLiveGroup = HttpApiBuilder.group(GovtechApi, "Asistente", (handlers) =>
  handlers
    .handle("preguntar", ({ payload }) =>
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        const config = yield* AsistenteConfig;
        const resultado = yield* asistente.responderConRuta(payload.mensaje);
        const base = {
          respuesta: resultado.respuesta,
          modelo: resultado.modelo ?? config.deployment,
          enrutamiento: resultado.enrutamiento,
        };
        return resultado.mensajeSeguimiento === undefined
          ? new RespuestaAsistente(base)
          : new RespuestaAsistente({
              ...base,
              mensajeSeguimiento: resultado.mensajeSeguimiento,
            });
      }),
    )
    .handle("estadisticasFuentes", () =>
      Effect.gen(function* () {
        const config = yield* AsistenteConfig;
        const registro = yield* RegistroConsultasMcp;
        const cromaConectado = config.croma !== undefined;
        return yield* registro.resumen({
          cromaConectado,
          modoCroma: cromaConectado ? "code-mode" : "desactivado",
        });
      }),
    ),
);

const ResultadoLive = HttpApiBuilder.group(GovtechApi, "Resultado", (handlers) =>
  handlers.handle("calcularResultado", ({ payload }) => {
    const { juicio, contexto, protocoloId, alertas } = payload;
    if (protocoloId === undefined) {
      return Effect.succeed(armarResultado(juicio, contexto, Option.none(), alertas));
    }
    const protocolo = protocoloPorId(protocoloId);
    if (Option.isNone(protocolo)) {
      return Effect.fail(new ProtocoloDesconocido({ protocoloId }));
    }
    return Effect.succeed(armarResultado(juicio, contexto, protocolo, alertas));
  }),
);

const CopilotoLive = HttpApiBuilder.group(GovtechApi, "Copiloto", (handlers) =>
  handlers
    .handle("pedirGuia", ({ payload }) => Effect.succeed(armarGuia(payload)))
    .handle("cerrarCopiloto", ({ payload }) => Effect.succeed(armarCierre(payload)))
    .handle("preguntarCopiloto", ({ payload }) =>
      Effect.gen(function* () {
        const chat = yield* ChatCopiloto;
        return yield* chat.preguntar(payload);
      }),
    ),
);

export type ApiDeps =
  | WhatsAppConfig
  | AvisosStore
  | CatarsisStore
  | WhatsApp
  | AsistenteConfig
  | Asistente
  | AnalizadorSentimiento
  | RegistroConsultasMcp
  | ChatCopiloto;

/**
 * Builds the live dependencies layer, allowing the server to plug in PostgreSQL-backed
 * `CatarsisStore` and `AvisosStore` layers while unit tests use in-memory defaults.
 */
export const createLiveDeps = <RC = never, RA = never>(
  catarsisStore: Layer.Layer<CatarsisStore, never, RC> = CatarsisStoreMemoriaLive,
  avisosStore: Layer.Layer<AvisosStore, never, RA> = AvisosStoreLive,
): Layer.Layer<ApiDeps, never, RC | RA> =>
  Layer.mergeAll(
    avisosStore,
    catarsisStore,
    WhatsAppLive.pipe(Layer.provideMerge(WhatsAppConfigLive)),
    Layer.mergeAll(AsistenteLive, AnalizadorSentimientoLive).pipe(
      Layer.provideMerge(AsistenteConfigLive),
      Layer.provideMerge(RegistroConsultasMcpMemoriaLive),
    ),
    ChatCopilotoLive.pipe(
      Layer.provide(ModelosCopilotoLive),
      Layer.provide(AsistenteConfigLive),
      Layer.provide(FetchHttpClient.layer),
    ),
  );

/** Live dependencies: environment configs, in-process stores, Kapso transport and Azure AI assistant. */
const LiveDeps: Layer.Layer<ApiDeps> = createLiveDeps();

/**
 * The complete HTTP application: handlers and platform services.
 *
 * Served by Bun through `HttpRouter.toWebHandler` locally and in Azure Container Apps.
 */
export const createApiLive = <R = never>(
  deps: Layer.Layer<ApiDeps, never, R> = LiveDeps,
): Layer.Layer<never, never, HttpRouter.HttpRouter | R> =>
  HttpApiBuilder.layer(GovtechApi).pipe(
    Layer.provide(SystemLive),
    Layer.provide(AvisosLive),
    Layer.provide(AsistenteLiveGroup),
    Layer.provide(ResultadoLive),
    Layer.provide(CopilotoLive),
    HttpRouter.provideRequest(deps),
    Layer.provide(Etag.layer),
    Layer.provide(HttpPlatform.layer),
    Layer.provide(FileSystem.layerNoop({})),
    Layer.provide(Path.layer),
  );

/** Platform services every `HttpApiBuilder.layer` needs. Shared with the catalog API. */
export const PlataformaHttpLive = Layer.mergeAll(
  Etag.layer,
  HttpPlatform.layer.pipe(Layer.provide(FileSystem.layerNoop({})), Layer.provide(Path.layer)),
  FileSystem.layerNoop({}),
  Path.layer,
);

export const cors = HttpMiddleware.cors({
  allowedMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["content-type", "authorization", "x-usuario-prueba", "x-avisos-token"],
});

/** Builds a standard `Request`/`Response` handler for local development, Azure Container Apps, and tests. */
export const createWebHandler = (deps: Layer.Layer<ApiDeps> = LiveDeps) =>
  HttpRouter.toWebHandler(createApiLive(deps), { middleware: cors });
