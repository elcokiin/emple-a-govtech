import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

/** Connection settings for the ClickHouse HTTP interface. */
export interface ClickHouseConfig {
  readonly url: string;
  readonly database: string;
  readonly user: string;
  readonly password: Redacted.Redacted<string>;
}

/** Effect Config definition resolved from Infisical, Alchemy bindings or `.env`. */
export const clickHouseConfig = Config.all({
  url: Config.String("CLICKHOUSE_URL"),
  database: Config.String("CLICKHOUSE_DATABASE"),
  user: Config.String("CLICKHOUSE_USER").pipe(Config.withDefault("default")),
  password: Config.Redacted("CLICKHOUSE_PASSWORD"),
});

/** Optional ClickHouse config so local offline development keeps working. */
export const optionalClickHouseConfig = Config.option(clickHouseConfig);

export class ClickHouseNotConfigured extends Schema.TaggedError<ClickHouseNotConfigured>()(
  "ClickHouseNotConfigured",
  {
    message: Schema.String,
  },
  { httpApiStatus: 503 },
) {}

export class ClickHouseRequestError extends Schema.TaggedError<ClickHouseRequestError>()(
  "ClickHouseRequestError",
  {
    message: Schema.String,
    statusCode: Schema.NullOr(Schema.Number),
  },
  { httpApiStatus: 502 },
) {}

export class ClickHouseDecodeError extends Schema.TaggedError<ClickHouseDecodeError>()(
  "ClickHouseDecodeError",
  {
    message: Schema.String,
  },
  { httpApiStatus: 502 },
) {}

export type ClickHouseError =
  | ClickHouseNotConfigured
  | ClickHouseRequestError
  | ClickHouseDecodeError;

export type ClickHouseParams = ReadonlyMap<string, string>;

export interface ClickHouseService {
  readonly database: Option.Option<string>;
  readonly ping: () => Effect.Effect<boolean, ClickHouseError>;
  readonly query: <S extends Schema.Decoder<S["Type"], never>>(
    sql: string,
    rowSchema: S,
    params?: ClickHouseParams,
  ) => Effect.Effect<ReadonlyArray<S["Type"]>, ClickHouseError>;
  readonly command: (
    sql: string,
    params?: ClickHouseParams,
  ) => Effect.Effect<void, ClickHouseError>;
  readonly insert: <S extends Schema.Codec<S["Type"], S["Encoded"], never, never>>(
    table: string,
    rowSchema: S,
    rows: ReadonlyArray<S["Type"]>,
  ) => Effect.Effect<void, ClickHouseError>;
}

const buildEndpointUrl = (
  baseUrl: string,
  pathname: string,
  database?: string,
  params?: ClickHouseParams,
): string => {
  const endpoint = new URL(pathname, baseUrl);
  if (database !== undefined) {
    endpoint.searchParams.set("database", database);
  }
  if (params !== undefined) {
    for (const [key, value] of params) {
      endpoint.searchParams.set(`param_${key}`, value);
    }
  }
  return endpoint.toString();
};

const authHeaders = (config: ClickHouseConfig): Headers => {
  const headers = new Headers({
    "Content-Type": "text/plain; charset=utf-8",
    "X-ClickHouse-User": config.user,
    "X-ClickHouse-Key": Redacted.value(config.password),
    "X-ClickHouse-Database": config.database,
  });
  return headers;
};

const formatErrorMessage = (error: Error | string): string =>
  error instanceof Error ? error.message : error;

const requestClickHouse = Effect.fn("ClickHouse.request")(function* (
  endpoint: string,
  init: RequestInit,
): Effect.fn.Return<Response, ClickHouseRequestError> {
  const response = yield* Effect.tryPromise({
    try: () => fetch(endpoint, init),
    catch: (cause) =>
      new ClickHouseRequestError({
        message:
          cause instanceof Error
            ? `ClickHouse request failed: ${formatErrorMessage(cause)}`
            : "ClickHouse request failed.",
        statusCode: null,
      }),
  });

  if (!response.ok) {
    const body = yield* Effect.tryPromise({
      try: () => response.text(),
      catch: () =>
        new ClickHouseRequestError({
          message: `ClickHouse returned HTTP ${response.status}.`,
          statusCode: response.status,
        }),
    });
    const detail = body.trim();
    return yield* new ClickHouseRequestError({
      message:
        detail.length > 0
          ? `ClickHouse returned HTTP ${response.status}: ${detail}`
          : `ClickHouse returned HTTP ${response.status}.`,
      statusCode: response.status,
    });
  }

  return response;
});

const appendJsonFormat = (sql: string): string => {
  const trimmed = sql.trim().replace(/;+$/, "");
  return `${trimmed}\nFORMAT JSON`;
};

const makeClickHouseService = (config: ClickHouseConfig): ClickHouseService => {
  const ping = Effect.fn("ClickHouse.ping")(function* () {
    const endpoint = buildEndpointUrl(config.url, "/ping");
    const response = yield* requestClickHouse(endpoint, { method: "GET" });
    const body = yield* Effect.tryPromise({
      try: () => response.text(),
      catch: (cause) =>
        new ClickHouseRequestError({
          message:
            cause instanceof Error
              ? `Failed reading ClickHouse ping response: ${cause.message}`
              : "Failed reading ClickHouse ping response.",
          statusCode: response.status,
        }),
    });
    return body.trim() === "Ok.";
  });

  const query = <S extends Schema.Decoder<S["Type"], never>>(
    sql: string,
    rowSchema: S,
    params?: ClickHouseParams,
  ): Effect.Effect<ReadonlyArray<S["Type"]>, ClickHouseError> =>
    Effect.gen(function* () {
      const endpoint = buildEndpointUrl(config.url, "/", config.database, params);
      const response = yield* requestClickHouse(endpoint, {
        method: "POST",
        headers: authHeaders(config),
        body: appendJsonFormat(sql),
      });
      const rawJson = yield* Effect.tryPromise({
        try: () => response.json(),
        catch: (cause) =>
          new ClickHouseDecodeError({
            message:
              cause instanceof Error
                ? `ClickHouse returned invalid JSON: ${cause.message}`
                : "ClickHouse returned invalid JSON.",
          }),
      });
      const envelopeSchema = Schema.Struct({
        data: Schema.Array(rowSchema),
      });
      const decoded = yield* Schema.decodeUnknownEffect(envelopeSchema)(rawJson).pipe(
        Effect.mapError(
          (cause) =>
            new ClickHouseDecodeError({
              message: `ClickHouse row schema mismatch: ${cause.message}`,
            }),
        ),
      );
      return decoded.data;
    });

  const command = Effect.fn("ClickHouse.command")(function* (
    sql: string,
    params?: ClickHouseParams,
  ) {
    const endpoint = buildEndpointUrl(config.url, "/", config.database, params);
    yield* requestClickHouse(endpoint, {
      method: "POST",
      headers: authHeaders(config),
      body: sql,
    });
  });

  const insert = <S extends Schema.Codec<S["Type"], S["Encoded"], never, never>>(
    table: string,
    rowSchema: S,
    rows: ReadonlyArray<S["Type"]>,
  ): Effect.Effect<void, ClickHouseError> =>
    Effect.gen(function* () {
      if (rows.length === 0) {
        return;
      }
      const encodedRows = yield* Schema.encodeUnknownEffect(Schema.Array(rowSchema))(rows).pipe(
        Effect.mapError(
          (cause) =>
            new ClickHouseDecodeError({
              message: `Failed encoding ClickHouse insert rows: ${cause.message}`,
            }),
        ),
      );
      const ndjson = encodedRows.map((row) => JSON.stringify(row)).join("\n");
      const endpoint = buildEndpointUrl(config.url, "/", config.database);
      yield* requestClickHouse(endpoint, {
        method: "POST",
        headers: authHeaders(config),
        body: `INSERT INTO ${table} FORMAT JSONEachRow\n${ndjson}\n`,
      });
    });

  return {
    database: Option.some(config.database),
    ping,
    query,
    command,
    insert,
  };
};

const unconfiguredMessage =
  "ClickHouse is not configured. Provide CLICKHOUSE_URL, CLICKHOUSE_DATABASE, CLICKHOUSE_USER and CLICKHOUSE_PASSWORD (e.g. via `infisical run --env=dev -- bun run dev`).";

const makeUnconfiguredService = (): ClickHouseService => ({
  database: Option.none(),
  ping: () => Effect.fail(new ClickHouseNotConfigured({ message: unconfiguredMessage })),
  query: () => Effect.fail(new ClickHouseNotConfigured({ message: unconfiguredMessage })),
  command: () => Effect.fail(new ClickHouseNotConfigured({ message: unconfiguredMessage })),
  insert: () => Effect.fail(new ClickHouseNotConfigured({ message: unconfiguredMessage })),
});

/** Runtime-agnostic ClickHouse HTTP client service for Bun and Cloudflare Workers. */
export class ClickHouse extends Context.Service<ClickHouse, ClickHouseService>()(
  "@govtech/api/clickhouse/ClickHouse",
) {
  static readonly layer = (config: ClickHouseConfig): Layer.Layer<ClickHouse> =>
    Layer.succeed(ClickHouse, ClickHouse.of(makeClickHouseService(config)));

  static readonly unconfigured: Layer.Layer<ClickHouse> = Layer.succeed(
    ClickHouse,
    ClickHouse.of(makeUnconfiguredService()),
  );

  static readonly layerFromConfig: Layer.Layer<ClickHouse, Config.ConfigError> = Layer.effect(
    ClickHouse,
    Effect.map(clickHouseConfig, (config) => ClickHouse.of(makeClickHouseService(config))),
  );

  static readonly layerFromOptionalConfig: Layer.Layer<ClickHouse, Config.ConfigError> =
    Layer.effect(
      ClickHouse,
      Effect.map(optionalClickHouseConfig, (maybeConfig) =>
        Option.match(maybeConfig, {
          onNone: () => ClickHouse.of(makeUnconfiguredService()),
          onSome: (config) => ClickHouse.of(makeClickHouseService(config)),
        }),
      ),
    );
}
