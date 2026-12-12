import * as Cloudflare from "@alchemy.run/cloudflare";
import { createApiFetch } from "@govtech/api";
import { clickHouseConfig } from "@govtech/api/clickhouse";
import * as Effect from "effect/Effect";

/**
 * Cloudflare Worker entry for the same Effect HTTP application that Bun serves
 * locally. Alchemy bundles this module and binds ClickHouse secrets from `.env`
 * or process env (per stage) via `effect/Config`.
 */
export default class ApiWorker extends Cloudflare.Worker<ApiWorker>()(
  "Api",
  { main: import.meta.url },
  Effect.gen(function* () {
    const clickHouse = yield* clickHouseConfig;
    return {
      fetch: createApiFetch(clickHouse),
    };
  }),
) {}
