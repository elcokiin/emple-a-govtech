import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import { Path } from "effect/Path";
import ApiWorker from "./api-worker.ts";
import CatalogoMcpWorker from "./catalogo-mcp-worker.ts";

/**
 * One stack owns the deployments:
 * - `Api` is a Worker running the Effect HTTP app (WhatsApp webhook, assistant, reminders).
 * - `CatalogoMcp` is a Worker exposing the Cuidadores Catalog & Manual V3 MCP endpoint at `/mcp`.
 * - `Web` is the Vite SPA uploaded as Worker static assets.
 *
 * The web build receives the API URL through `VITE_API_URL`, so the browser
 * never needs a hard-coded environment URL.
 */
export default Alchemy.Stack(
  "Govtech",
  {
    providers: Cloudflare.providers(),
    // A dedicated store keeps this project's state away from the account-wide
    // `alchemy-state-store`, so an Alchemy upgrade here cannot lock out older
    // deploys in other projects on the same account.
    state: Cloudflare.state({ workerName: "govtech-state" }),
  },
  Effect.gen(function* () {
    const api = yield* ApiWorker;
    const mcp = yield* CatalogoMcpWorker;
    const path = yield* Path;

    const web = yield* Cloudflare.Website.Vite("Web", {
      rootDir: path.resolve(import.meta.dirname, "../../../apps/web"),
      env: {
        VITE_API_URL: api.url.as<string>(),
      },
      assets: {
        notFoundHandling: "single-page-application",
      },
    });

    return {
      apiUrl: api.url.as<string>(),
      mcpUrl: mcp.url.as<string>(),
      webUrl: web.url.as<string>(),
    };
  }).pipe(Effect.orDie),
);
