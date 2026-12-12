import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Infisical from "@alchemy.run/infisical";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import { Path } from "effect/Path";
import ApiWorker from "./api-worker.ts";

const infisicalProject = process.env.INFISICAL_PROJECT ?? "emple-a-govtech";

const infisicalEnvironmentForStage = (stage: string): "dev" | "staging" | "prod" => {
  if (stage === "prod") return "prod";
  if (stage === "staging") return "staging";
  return "dev";
};

/**
 * One stack owns both deployments:
 * - `Api` is a Worker running the Effect HTTP app with ClickHouse secrets from Infisical.
 * - `Web` is the Vite SPA uploaded as Worker static assets.
 *
 * Infisical supplies stage secrets (`prod` -> `prod`, `staging` -> `staging`,
 * any dev or preview stage -> `dev`). Shell env vars still override Infisical.
 */
export default Alchemy.Stack(
  "Govtech",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
    secrets: [
      Infisical.Secrets(({ stage }) => ({
        project: infisicalProject,
        environment: infisicalEnvironmentForStage(stage),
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
