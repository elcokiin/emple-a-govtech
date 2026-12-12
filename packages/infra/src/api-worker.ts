import * as Cloudflare from "@alchemy.run/cloudflare";
import { ApiFetch } from "@govtech/api";
import * as Effect from "effect/Effect";

/**
 * Cloudflare Worker entry for the same Effect HTTP application that Bun serves
 * locally. Alchemy bundles this module; `fetch` is an Effect HTTP handler.
 */
export default class ApiWorker extends Cloudflare.Worker<ApiWorker>()(
  "Api",
  { main: import.meta.url },
  Effect.succeed({
    fetch: ApiFetch,
  }),
) {}
