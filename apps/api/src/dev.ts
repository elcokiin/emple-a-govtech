import * as Context from "effect/Context";
import { createWebHandler } from "./app.ts";

const { handler, dispose } = createWebHandler();
const port = Number(process.env.PORT ?? 3001);

const server = Bun.serve({
  port,
  fetch: (request) => handler(request, Context.empty()),
});

console.log(`API listening on ${server.url.href}`);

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
