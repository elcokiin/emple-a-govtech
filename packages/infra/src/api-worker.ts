import * as Cloudflare from "@alchemy.run/cloudflare";
import type { KVNamespace } from "@cloudflare/workers-types";
import { createApiFetch } from "@govtech/api";
import {
  AnalizadorSentimientoLive,
  AsistenteConfigLive,
  AsistenteLive,
  RegistroConsultasMcp,
  crearRegistroConsultasMcpEnMemoria,
} from "@govtech/asistente";
import { PreferenciaAvisos } from "@govtech/domain/avisos";
import { RegistroCatarsis, construirRegistroCatarsis } from "@govtech/domain/catarsis";
import { AvisosStore, CatarsisStore, WhatsAppConfigLive, WhatsAppLive } from "@govtech/whatsapp";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

/** Declared once; yielding `ReadWriteNamespace` provisions it and binds it to this Worker. */
const AvisosKv = Cloudflare.KV.Namespace("AvisosKv");

/**
 * Module scope lives as long as the isolate, so the counters survive between requests. A new
 * isolate still starts at zero; persisting the history needs KV, D1 or Postgres.
 */
const registroFuentes = crearRegistroConsultasMcpEnMemoria();
const RegistroConsultasFuentesLive = Layer.succeed(RegistroConsultasMcp, registroFuentes);

function almacenAvisos(namespace: KVNamespace): Layer.Layer<AvisosStore> {
  return Layer.succeed(AvisosStore, {
    obtener: (telefono) =>
      Effect.tryPromise({
        try: () => namespace.get(`avisos:${telefono}`, "json"),
        catch: () => new Error("KV no disponible."),
      }).pipe(
        Effect.orElseSucceed(() => null),
        Effect.flatMap((guardado) =>
          guardado === null
            ? Effect.succeed(Option.none<PreferenciaAvisos>())
            : Schema.decodeUnknownEffect(PreferenciaAvisos)(guardado).pipe(Effect.option),
        ),
      ),
    guardar: (telefono, preferencia) =>
      Effect.tryPromise({
        try: () => namespace.put(`avisos:${telefono}`, JSON.stringify(preferencia)),
        catch: () => new Error("KV no disponible."),
      }).pipe(Effect.orDie),
  });
}

function almacenCatarsis(namespace: KVNamespace): Layer.Layer<CatarsisStore> {
  const leer = (clave: string) =>
    Effect.tryPromise({
      try: () => namespace.get(clave, "json"),
      catch: () => new Error("KV no disponible."),
    }).pipe(
      Effect.orElseSucceed(() => null),
      Effect.flatMap((guardado) =>
        guardado === null
          ? Effect.succeed(Option.none<RegistroCatarsis>())
          : Schema.decodeUnknownEffect(RegistroCatarsis)(guardado).pipe(Effect.option),
      ),
    );

  const escribir = (clave: string, valor: RegistroCatarsis) =>
    Effect.tryPromise({
      try: () => namespace.put(clave, JSON.stringify(valor)),
      catch: () => new Error("KV no disponible."),
    }).pipe(Effect.orDie);

  const persistirClaves = (registro: RegistroCatarsis) =>
    Effect.gen(function* () {
      yield* escribir(`catarsis:id:${registro.id}`, registro);
      yield* escribir(`catarsis:pendiente:${registro.identidadWhatsapp}`, registro);
      if (registro.mensajeWhatsappId !== undefined) {
        yield* escribir(`catarsis:msg:${registro.mensajeWhatsappId}`, registro);
      }
    });

  return Layer.succeed(CatarsisStore, {
    guardarPendiente: (entrada) =>
      Effect.gen(function* () {
        if (entrada.mensajeWhatsappId !== undefined) {
          const existente = yield* leer(`catarsis:msg:${entrada.mensajeWhatsappId}`);
          if (Option.isSome(existente)) {
            return { registro: existente.value, creado: false };
          }
        }
        const registro = construirRegistroCatarsis({
          id: crypto.randomUUID(),
          mensajeWhatsappId: entrada.mensajeWhatsappId,
          identidadWhatsapp: entrada.identidadWhatsapp,
          telefono: entrada.telefono,
          cuidadorId: null,
          entidadCodigo: null,
          transcripcion: entrada.transcripcion,
          datosOcultos: entrada.datosOcultos,
          estadoConsentimiento: "pendiente",
          analisis: null,
          recibidoEn: new Date().toISOString(),
          consentidoEn: null,
        });
        yield* persistirClaves(registro);
        return { registro, creado: true };
      }),

    obtenerPendiente: (identidadWhatsapp) =>
      leer(`catarsis:pendiente:${identidadWhatsapp}`).pipe(
        Effect.map((opt) =>
          Option.filter(opt, (item) => item.estadoConsentimiento === "pendiente"),
        ),
      ),

    autorizar: (id, analisis) =>
      Effect.gen(function* () {
        const actual = yield* leer(`catarsis:id:${id}`);
        if (Option.isNone(actual)) {
          return Option.none<RegistroCatarsis>();
        }
        if (actual.value.estadoConsentimiento !== "pendiente") {
          return actual;
        }
        const actualizado = construirRegistroCatarsis({
          id: actual.value.id,
          mensajeWhatsappId: actual.value.mensajeWhatsappId,
          identidadWhatsapp: actual.value.identidadWhatsapp,
          telefono: actual.value.telefono,
          cuidadorId: actual.value.cuidadorId,
          entidadCodigo: actual.value.entidadCodigo,
          transcripcion: actual.value.transcripcion,
          datosOcultos: actual.value.datosOcultos,
          estadoConsentimiento: "autorizado",
          analisis,
          recibidoEn: actual.value.recibidoEn,
          consentidoEn: new Date().toISOString(),
        });
        yield* persistirClaves(actualizado);
        return Option.some(actualizado);
      }),

    rechazar: (id) =>
      Effect.gen(function* () {
        const actual = yield* leer(`catarsis:id:${id}`);
        if (Option.isNone(actual)) {
          return Option.none<RegistroCatarsis>();
        }
        if (actual.value.estadoConsentimiento !== "pendiente") {
          return actual;
        }
        const actualizado = construirRegistroCatarsis({
          id: actual.value.id,
          mensajeWhatsappId: actual.value.mensajeWhatsappId,
          identidadWhatsapp: actual.value.identidadWhatsapp,
          telefono: actual.value.telefono,
          cuidadorId: actual.value.cuidadorId,
          entidadCodigo: actual.value.entidadCodigo,
          transcripcion: actual.value.transcripcion,
          datosOcultos: actual.value.datosOcultos,
          estadoConsentimiento: "rechazado",
          analisis: null,
          recibidoEn: actual.value.recibidoEn,
          consentidoEn: new Date().toISOString(),
        });
        yield* persistirClaves(actualizado);
        return Option.some(actualizado);
      }),
  });
}

/**
 * Cloudflare Worker entry for the same Effect HTTP application that Bun serves
 * locally. Opt-ins live in KV so every isolate sees the same preference.
 * Secrets are resolved from the deploy environment and bound as `secret_text`.
 */
export default class ApiWorker extends Cloudflare.Worker<ApiWorker>()(
  "Api",
  {
    main: import.meta.url,
    env: {
      KAPSO_API_BASE_URL: Config.String("KAPSO_API_BASE_URL").pipe(
        Config.withDefault("https://api.kapso.ai"),
      ),
      KAPSO_API_KEY: Config.Redacted("KAPSO_API_KEY"),
      KAPSO_PHONE_NUMBER_ID: Config.String("KAPSO_PHONE_NUMBER_ID"),
      KAPSO_WEBHOOK_SECRET: Config.Redacted("KAPSO_WEBHOOK_SECRET"),
      KAPSO_TEMPLATE_RECORDATORIO: Config.String("KAPSO_TEMPLATE_RECORDATORIO").pipe(
        Config.withDefault(""),
      ),
      AVISOS_TOKEN: Config.Redacted("AVISOS_TOKEN"),
      AZURE_FOUNDRY_ENDPOINT: Config.String("AZURE_FOUNDRY_ENDPOINT").pipe(Config.withDefault("")),
      AZURE_FOUNDRY_API_KEY: Config.Redacted("AZURE_FOUNDRY_API_KEY"),
      AZURE_FOUNDRY_DEPLOYMENT: Config.String("AZURE_FOUNDRY_DEPLOYMENT").pipe(
        Config.withDefault(""),
      ),
      CROMA_API_KEY: Config.Redacted("CROMA_API_KEY").pipe(Config.withDefault(Redacted.make(""))),
      CROMA_MCP_URL: Config.String("CROMA_MCP_URL").pipe(Config.withDefault("")),
      TYPESAFE_API_KEY: Config.Redacted("TYPESAFE_API_KEY").pipe(
        Config.withDefault(Redacted.make("")),
      ),
      TYPESAFE_MODEL: Config.String("TYPESAFE_MODEL").pipe(Config.withDefault("")),
      TYPESAFE_API_URL: Config.String("TYPESAFE_API_URL").pipe(Config.withDefault("")),
      APP_WEB_URL: Config.String("APP_WEB_URL").pipe(Config.withDefault("")),
      MCP_SERVERS: Config.String("MCP_SERVERS").pipe(Config.withDefault("")),
      CATALOGO_MCP_URL: Config.String("CATALOGO_MCP_URL").pipe(Config.withDefault("")),
      CATALOGO_MCP_TOKEN: Config.Redacted("CATALOGO_MCP_TOKEN").pipe(
        Config.withDefault(Redacted.make("")),
      ),
    },
  },
  Effect.gen(function* () {
    yield* Cloudflare.KV.ReadWriteNamespace(AvisosKv);

    return {
      fetch: Effect.flatMap(
        Effect.gen(function* () {
          const entorno = yield* Cloudflare.WorkerEnvironment;
          const namespace: KVNamespace = entorno.AvisosKv;

          return Layer.mergeAll(
            almacenAvisos(namespace),
            almacenCatarsis(namespace),
            WhatsAppLive.pipe(Layer.provideMerge(WhatsAppConfigLive)),
            Layer.mergeAll(AsistenteLive, AnalizadorSentimientoLive).pipe(
              Layer.provideMerge(AsistenteConfigLive),
              Layer.provideMerge(RegistroConsultasFuentesLive),
            ),
          );
        }),
        (deps) => createApiFetch(deps),
      ),
    };
  }).pipe(Effect.provide(Cloudflare.KV.ReadWriteNamespaceBinding)),
) {}
