import * as Cloudflare from "@alchemy.run/cloudflare";
import { createCatalogoMcpWorkerFetch } from "@govtech/api/mcp";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";

/**
 * Dedicated Cloudflare Worker exposing the Cuidadores Catalog & Manual V3 Streamable HTTP MCP
 * server at `/mcp` (`2026-07-28`, request-scoped). Backed by the bundled reviewed catalog seed
 * and Manual V3 reference so deployed bots and external MCP clients can query protocols,
 * principles, Reto Diario cards, practice cases, and the 2026 training matrix with citations.
 */
export default class CatalogoMcpWorker extends Cloudflare.Worker<CatalogoMcpWorker>()(
  "CatalogoMcp",
  {
    main: import.meta.url,
    env: {
      CATALOGO_MCP_TOKEN: Config.Redacted("CATALOGO_MCP_TOKEN").pipe(
        Config.withDefault(Redacted.make("")),
      ),
    },
  },
  Effect.succeed({
    fetch: Effect.flatMap(Cloudflare.WorkerEnvironment, (entorno) => {
      const crudo = entorno.CATALOGO_MCP_TOKEN;
      const token = Predicate.isString(crudo) ? crudo.trim() : "";
      return createCatalogoMcpWorkerFetch(token === "" ? {} : { token });
    }),
  }),
) {}
