import { existsSync } from "node:fs";
import nodePath from "node:path";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import { Path } from "effect/Path";
import ApiWorker from "./api-worker.ts";

const repoRoot = nodePath.resolve(import.meta.dirname, "../../..");

const existingDotEnvFiles = (stage: string): ReadonlyArray<string> =>
  [
    nodePath.join(repoRoot, ".env"),
    nodePath.join(repoRoot, `.env.${stage}`),
    nodePath.join(repoRoot, ".env.local"),
  ].filter((file) => existsSync(file));

/**
 * One stack owns both deployments:
 * - `Api` is a Worker running the Effect HTTP app with ClickHouse bindings from `.env` / env vars.
 * - `Web` is the Vite SPA uploaded as Worker static assets.
 *
 * Loads root `.env`, `.env.<stage>` and `.env.local` when present; shell env vars override files.
 */
export default Alchemy.Stack(
  "Govtech",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
    secrets: [
      Alchemy.Secrets.DotEnv(({ stage }) => ({
        path: existingDotEnvFiles(stage),
      })),
    ],
  },
  Effect.gen(function* () {
    const api = yield* ApiWorker;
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
      webUrl: web.url.as<string>(),
    };
  }).pipe(Effect.orDie),
);
