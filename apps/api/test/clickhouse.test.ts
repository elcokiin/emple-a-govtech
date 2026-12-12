import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ClickHouse, type ClickHouseConfig } from "../src/clickhouse.ts";

interface CapturedRequest {
  readonly method: string;
  readonly url: string;
  readonly user: string | undefined;
  readonly key: string | undefined;
  readonly database: string | undefined;
  readonly body: string;
}

const captured: Array<CapturedRequest> = [];
let nextStatus = 200;
let nextBody = "Ok.\n";

const readBody = (req: IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    const chunks: Array<Buffer> = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });

const readSingleHeader = (value: string | Array<string> | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  void (async () => {
    const body = await readBody(req);
    captured.push({
      method: req.method ?? "GET",
      url: req.url ?? "/",
      user: readSingleHeader(req.headers["x-clickhouse-user"]),
      key: readSingleHeader(req.headers["x-clickhouse-key"]),
      database: readSingleHeader(req.headers["x-clickhouse-database"]),
      body,
    });
    res.statusCode = nextStatus;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(nextBody);
  })();
});

let baseUrl = "";

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Number }))(
    server.address(),
  );
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
});

const makeConfig = (): ClickHouseConfig => ({
  url: baseUrl,
  database: "govtech_dev",
  user: "dev_user",
  password: Redacted.make("secret-pass"),
});

class EventCount extends Schema.Class<EventCount>("EventCount")({
  case_id: Schema.String,
  total: Schema.Number,
}) {}

describe("ClickHouse service", () => {
  it("pings ClickHouse over HTTP", async () => {
    captured.length = 0;
    nextStatus = 200;
    nextBody = "Ok.\n";

    const ok = await Effect.runPromise(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        return yield* ch.ping();
      }).pipe(Effect.provide(ClickHouse.layer(makeConfig()))),
    );

    expect(ok).toBe(true);
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.url).toBe("/ping");
  });

  it("queries with FORMAT JSON, auth headers, bound params and Schema decoding", async () => {
    captured.length = 0;
    nextStatus = 200;
    nextBody = JSON.stringify({
      data: [{ case_id: "C01", total: 12 }],
    });

    const rows = await Effect.runPromise(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        return yield* ch.query(
          "SELECT case_id, count() AS total FROM practice_events WHERE case_id = {caseId:String} GROUP BY case_id;",
          EventCount,
          new Map([["caseId", "C01"]]),
        );
      }).pipe(Effect.provide(ClickHouse.layer(makeConfig()))),
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.case_id).toBe("C01");
    expect(rows[0]?.total).toBe(12);
    expect(captured[0]?.url).toBe("/?database=govtech_dev&param_caseId=C01");
    expect(captured[0]?.user).toBe("dev_user");
    expect(captured[0]?.key).toBe("secret-pass");
    expect(captured[0]?.database).toBe("govtech_dev");
    expect(captured[0]?.body).toContain("FORMAT JSON");
    expect(captured[0]?.body).not.toContain(";");
  });

  it("inserts rows encoded as JSONEachRow NDJSON", async () => {
    captured.length = 0;
    nextStatus = 200;
    nextBody = "";

    await Effect.runPromise(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        yield* ch.insert("event_counts", EventCount, [
          new EventCount({ case_id: "C01", total: 3 }),
          new EventCount({ case_id: "C02", total: 7 }),
        ]);
      }).pipe(Effect.provide(ClickHouse.layer(makeConfig()))),
    );

    expect(captured).toHaveLength(1);
    expect(captured[0]?.body).toBe(
      [
        "INSERT INTO event_counts FORMAT JSONEachRow",
        '{"case_id":"C01","total":3}',
        '{"case_id":"C02","total":7}',
        "",
      ].join("\n"),
    );
  });

  it("fails with ClickHouseRequestError on non-2xx responses", async () => {
    captured.length = 0;
    nextStatus = 403;
    nextBody = "Authentication failed";

    const exit = await Effect.runPromiseExit(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        return yield* ch.command("SELECT 1");
      }).pipe(Effect.provide(ClickHouse.layer(makeConfig()))),
    );

    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("fails with ClickHouseDecodeError when rows do not match schema", async () => {
    captured.length = 0;
    nextStatus = 200;
    nextBody = JSON.stringify({ data: [{ case_id: "C01", total: "not-a-number" }] });

    const exit = await Effect.runPromiseExit(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        return yield* ch.query("SELECT case_id, total FROM event_counts", EventCount);
      }).pipe(Effect.provide(ClickHouse.layer(makeConfig()))),
    );

    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("returns ClickHouseNotConfigured when unconfigured", async () => {
    const exit = await Effect.runPromiseExit(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        expect(Option.isNone(ch.database)).toBe(true);
        return yield* ch.ping();
      }).pipe(Effect.provide(ClickHouse.unconfigured)),
    );

    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("loads configuration from ConfigProvider", async () => {
    captured.length = 0;
    nextStatus = 200;
    nextBody = "Ok.\n";

    const provider = ConfigProvider.fromEnv({
      env: {
        CLICKHOUSE_URL: baseUrl,
        CLICKHOUSE_DATABASE: "govtech_prod",
        CLICKHOUSE_USER: "prod_user",
        CLICKHOUSE_PASSWORD: "prod-password",
      },
    });

    const dbName = await Effect.runPromise(
      Effect.gen(function* () {
        const ch = yield* ClickHouse;
        const ok = yield* ch.ping();
        expect(ok).toBe(true);
        return ch.database;
      }).pipe(
        Effect.provide(ClickHouse.layerFromConfig),
        Effect.provide(ConfigProvider.layer(provider)),
      ),
    );

    expect(Option.getOrUndefined(dbName)).toBe("govtech_prod");
  });
});
