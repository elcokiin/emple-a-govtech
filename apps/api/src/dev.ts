import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { createWebHandler } from "./app.ts";
import { optionalClickHouseConfig } from "./clickhouse.ts";

const resolvedClickHouse = Effect.runSync(optionalClickHouseConfig.parse(ConfigProvider.fromEnv()));

const { handler, dispose } = createWebHandler(Option.getOrUndefined(resolvedClickHouse));
const port = Number(process.env.PORT ?? 3001);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on ${server.url.href}`);
Option.match(resolvedClickHouse, {
  onNone: () => {
    console.log("ClickHouse: offline (set CLICKHOUSE_* or run with `infisical run --env=dev --`)");
  },
  onSome: (config) => {
    console.log(`ClickHouse: connected to ${config.database} (${config.url})`);
  },
});

const shutdown = async () => {
  await dispose();
  await server.stop();
  process.exit(0);
};

const handleSignal = () => {
  void shutdown();
};

process.on("SIGINT", handleSignal);
process.on("SIGTERM", handleSignal);
