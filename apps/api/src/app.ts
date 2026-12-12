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
import { ClickHouse, type ClickHouseConfig } from "./clickhouse.ts";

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
 * Builds the complete HTTP application layer with the given ClickHouse layer.
 *
 * It is runtime-agnostic. Bun serves it through `toWebHandler`; Alchemy serves
 * it on Cloudflare Workers through `toHttpEffect`.
 */
export const createApiLive = (clickHouseLayer: Layer.Layer<ClickHouse> = ClickHouse.unconfigured) =>
  HttpApiBuilder.layer(GovtechApi).pipe(
    Layer.provide(SystemLive),
    Layer.provide(clickHouseLayer),
    Layer.provide(Etag.layer),
    Layer.provide(HttpPlatform.layer),
    Layer.provide(FileSystem.layerNoop({})),
    Layer.provide(Path.layer),
  );

/** Default offline-capable HTTP application layer. */
export const ApiLive = createApiLive();

const cors = HttpMiddleware.cors({
  allowedMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["content-type", "authorization"],
});

/** Builds a standard `Request`/`Response` handler for local development and tests. */
export const createWebHandler = (clickHouseConfig?: ClickHouseConfig) =>
  HttpRouter.toWebHandler(
    clickHouseConfig ? createApiLive(ClickHouse.layer(clickHouseConfig)) : ApiLive,
    { middleware: cors },
  );

/** Builds the HTTP effect consumed by the Cloudflare Worker runtime. */
export const createApiFetch = (clickHouseConfig?: ClickHouseConfig) =>
  Effect.map(
    HttpRouter.toHttpEffect(
      clickHouseConfig ? createApiLive(ClickHouse.layer(clickHouseConfig)) : ApiLive,
    ),
    cors,
  );

/** Default offline-capable HTTP effect. */
export const ApiFetch = createApiFetch();
