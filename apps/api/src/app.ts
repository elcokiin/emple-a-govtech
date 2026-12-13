import { GovtechApi } from "@govtech/domain/api";
import { Health, Hello } from "@govtech/domain/hello";
import * as Effect from "effect/Effect";
import * as Etag from "effect/http/Etag";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpPlatform from "effect/http/HttpPlatform";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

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

/**
 * The complete HTTP application: handlers and platform services.
 *
 * It is runtime-agnostic. Bun serves it through `toWebHandler`; Alchemy serves
 * it on Cloudflare Workers through `toHttpEffect`.
 */
export const ApiLive = HttpApiBuilder.layer(GovtechApi).pipe(
  Layer.provide(SystemLive),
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
  allowedHeaders: ["content-type", "authorization", "x-usuario-prueba"],
});

/** Builds a standard `Request`/`Response` handler for local development and tests. */
export const createWebHandler = () => HttpRouter.toWebHandler(ApiLive, { middleware: cors });

/** The HTTP effect consumed by the Cloudflare Worker runtime. */
export const ApiFetch = Effect.map(HttpRouter.toHttpEffect(ApiLive), cors);
