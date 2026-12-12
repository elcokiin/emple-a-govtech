import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import { ClickHouse, clickHouseConfig } from "./clickhouse.ts";

const validIdentifier = /^[A-Za-z_][A-Za-z0-9_]*$/;

const splitStatements = (sql: string): ReadonlyArray<string> =>
  sql
    .split(";")
    .map((statement) =>
      statement
        .split("\n")
        .filter((line) => !line.trimStart().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter((statement) => statement.length > 0);

const run = Effect.gen(function* () {
  const config = yield* clickHouseConfig.parse(ConfigProvider.fromEnv());

  if (!validIdentifier.test(config.database)) {
    return yield* Effect.fail(
      new Error(`Invalid CLICKHOUSE_DATABASE identifier: "${config.database}"`),
    );
  }

  const adminClient = ClickHouse.layer({
    url: config.url,
    database: "default",
    user: config.user,
    password: config.password,
  });

  yield* Effect.gen(function* () {
    const ch = yield* ClickHouse;
    yield* ch.command(`CREATE DATABASE IF NOT EXISTS \`${config.database}\``);
  }).pipe(Effect.provide(adminClient));

  const sqlDir = path.resolve(import.meta.dirname, "../../../sql");
  const files = (yield* Effect.tryPromise(() => readdir(sqlDir)))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const targetClient = ClickHouse.layer(config);

  yield* Effect.gen(function* () {
    const ch = yield* ClickHouse;
    for (const file of files) {
      const content = yield* Effect.tryPromise(() => readFile(path.join(sqlDir, file), "utf8"));
      const statements = splitStatements(content);
      for (const statement of statements) {
        yield* ch.command(statement);
      }
      console.log(`Applied sql/${file} -> ${config.database}`);
    }
  }).pipe(Effect.provide(targetClient));
});

await Effect.runPromise(run);
