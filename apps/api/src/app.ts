import { GovtechApi } from "@govtech/domain/api";
import { RespuestaAsistente } from "@govtech/domain/asistente";
import {
  AccesoDenegado,
  AvisoEnviado,
  AvisoNoConfigurado,
  AvisoSinPermiso,
  DestinatarioInvalido,
  EstadoAviso,
  EventoMensajeRecibido,
  FirmaInvalida,
  PreferenciaAvisos,
  PreferenciaNoEncontrada,
} from "@govtech/domain/avisos";
import { Health, Hello } from "@govtech/domain/hello";
import { esPedidoDeBaja, esTelefonoValido, normalizarTelefono, textoDeAviso } from "@govtech/utils";
import * as Option from "effect/Option";
import * as Effect from "effect/Effect";
import * as Etag from "effect/http/Etag";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpPlatform from "effect/http/HttpPlatform";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { AvisoConfig, AvisoConfigLive } from "./avisos/config.ts";
import { verificarFirma } from "./avisos/firma.ts";
import { AvisosStore, AvisosStoreLive } from "./avisos/store.ts";
import { WhatsApp, WhatsAppLive } from "./avisos/whatsapp.ts";
import { Asistente, AsistenteLive } from "./asistente/cliente.ts";
import { AsistenteConfig, AsistenteConfigLive } from "./asistente/config.ts";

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
        const config = yield* AvisoConfig;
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
        const identidad = payload.bsuid ?? payload.telefono;

        if (identidad === undefined) {
          return yield* Effect.fail(
            new DestinatarioInvalido({ motivo: "Falta el teléfono o el BSUID de destino." }),
          );
        }

        const preferencia = yield* store.obtener(identidad);

        if (payload.telefono !== undefined) {
          if (Option.isNone(preferencia) || !preferencia.value.acepta) {
            return yield* Effect.fail(new AvisoSinPermiso({ destinatario: identidad }));
          }
        } else if (Option.isSome(preferencia) && !preferencia.value.acepta) {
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
        const config = yield* AvisoConfig;
        const secreto = config.kapsoWebhookSecret;

        if (secreto === undefined) {
          return yield* Effect.fail(
            new AvisoNoConfigurado({ motivo: "Falta configurar KAPSO_WEBHOOK_SECRET." }),
          );
        }

        const cuerpo = yield* request.text.pipe(Effect.orDie);
        const firma = request.headers["x-webhook-signature"];
        const firmaValida =
          firma === undefined ? false : yield* verificarFirma(secreto, cuerpo, firma);

        if (!firmaValida) {
          return yield* Effect.fail(new FirmaInvalida({ motivo: "Firma del webhook inválida." }));
        }

        if (request.headers["x-webhook-event"] !== "whatsapp.message.received") {
          return { ok: true };
        }

        const decodificado = yield* Schema.decodeUnknownEffect(
          Schema.fromJsonString(EventoMensajeRecibido),
        )(cuerpo).pipe(Effect.option);

        if (Option.isNone(decodificado)) {
          return { ok: true };
        }

        const evento = decodificado.value;
        if (
          config.kapsoPhoneNumberId !== undefined &&
          evento.conversation.phone_number_id !== config.kapsoPhoneNumberId
        ) {
          return { ok: true };
        }

        const texto = evento.message.text;
        if (evento.message.type !== "text" || texto === undefined) {
          return { ok: true };
        }

        const bsuid = evento.conversation.business_scoped_user_id;
        const crudo = evento.conversation.phone_number?.trim();
        const telefono =
          crudo === undefined
            ? undefined
            : normalizarTelefono(crudo.startsWith("+") ? crudo : `+${crudo}`);
        const telefonoValido = telefono !== undefined && esTelefonoValido(telefono);
        const identidad = bsuid ?? (telefonoValido ? telefono : undefined);

        if (identidad === undefined) {
          return { ok: true };
        }

        const destinatario = {
          telefono: telefonoValido ? telefono : undefined,
          bsuid,
        };

        if (esPedidoDeBaja(texto.body)) {
          const store = yield* AvisosStore;
          const preferencia = new PreferenciaAvisos({
            acepta: false,
            actualizado: new Date().toISOString(),
          });
          yield* store.guardar(identidad, preferencia);

          if (telefonoValido && bsuid !== undefined) {
            yield* store.guardar(telefono, preferencia);
          }

          const whatsapp = yield* WhatsApp;
          yield* whatsapp.enviarConfirmacionDeBaja(destinatario).pipe(Effect.ignore);
          return { ok: true };
        }

        const store = yield* AvisosStore;
        const preferencia = yield* store.obtener(identidad);
        const bloqueado = Option.isSome(preferencia) && !preferencia.value.acepta;

        if (!bloqueado && config.practicaUrl !== undefined) {
          const whatsapp = yield* WhatsApp;
          yield* whatsapp.enviarTexto(destinatario, textoDeAviso(config.practicaUrl));
        }

        return { ok: true };
      }),
    ),
);

const AsistenteLiveGroup = HttpApiBuilder.group(GovtechApi, "Asistente", (handlers) =>
  handlers.handle("preguntar", ({ payload }) =>
    Effect.gen(function* () {
      const asistente = yield* Asistente;
      const config = yield* AsistenteConfig;
      const respuesta = yield* asistente.responder(payload.mensaje);
      return new RespuestaAsistente({ respuesta, modelo: config.deployment });
    }),
  ),
);

export type ApiDeps = AvisoConfig | AvisosStore | WhatsApp | AsistenteConfig | Asistente;

/** Live dependencies: the environment, one in-process store and the Kapso sender. */
const LiveDeps: Layer.Layer<ApiDeps> = Layer.mergeAll(
  AvisosStoreLive,
  WhatsAppLive.pipe(Layer.provideMerge(AvisoConfigLive)),
  AsistenteLive.pipe(Layer.provideMerge(AsistenteConfigLive)),
);

/**
 * The complete HTTP application: handlers and platform services.
 *
 * It is runtime-agnostic. Bun serves it through `toWebHandler`; Alchemy serves
 * it on Cloudflare Workers through `toHttpEffect`.
 */
export const createApiLive = (
  deps: Layer.Layer<ApiDeps> = LiveDeps,
): Layer.Layer<never, never, HttpRouter.HttpRouter> =>
  HttpApiBuilder.layer(GovtechApi).pipe(
    Layer.provide(SystemLive),
    Layer.provide(AvisosLive),
    Layer.provide(AsistenteLiveGroup),
    HttpRouter.provideRequest(deps),
    Layer.provide(Etag.layer),
    Layer.provide(HttpPlatform.layer),
    Layer.provide(FileSystem.layerNoop({})),
    Layer.provide(Path.layer),
  );

const cors = HttpMiddleware.cors({
  allowedMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["content-type", "authorization", "x-avisos-token"],
});

/** Builds a standard `Request`/`Response` handler for local development and tests. */
export const createWebHandler = (deps: Layer.Layer<ApiDeps> = LiveDeps) =>
  HttpRouter.toWebHandler(createApiLive(deps), { middleware: cors });

/** Builds the fetch effect for a runtime that injects its own store (Cloudflare KV). */
export const createApiFetch = (deps: Layer.Layer<ApiDeps> = LiveDeps) =>
  Effect.map(HttpRouter.toHttpEffect(createApiLive(deps)), cors);

/** The HTTP effect consumed by the Cloudflare Worker runtime with the default layers. */
export const ApiFetch = createApiFetch();

export { AvisoConfig, AvisoConfigLive, leerConfiguracion } from "./avisos/config.ts";
export { AvisosStore } from "./avisos/store.ts";
export { WhatsApp, WhatsAppLive } from "./avisos/whatsapp.ts";
export { Asistente, AsistenteLive } from "./asistente/cliente.ts";
export {
  AsistenteConfig,
  AsistenteConfigLive,
  leerConfiguracionAsistente,
} from "./asistente/config.ts";
