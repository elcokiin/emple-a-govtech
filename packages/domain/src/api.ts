import * as HttpApi from "effect/http-api/HttpApi";
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint";
import * as HttpApiGroup from "effect/http-api/HttpApiGroup";
import { Health, Hello } from "./hello.ts";
import { API_PREFIX, HEALTH_PATH, HELLO_PATH } from "./routes.ts";

const hello = HttpApiEndpoint.get("hello", HELLO_PATH, { success: Hello });
const health = HttpApiEndpoint.get("health", HEALTH_PATH, { success: Health });

/** HTTP surface shared by the API server and its clients. */
export class SystemGroup extends HttpApiGroup.make("System")
  .add(hello)
  .add(health)
  .prefix(API_PREFIX) {}

/** Root API description. Import this instead of duplicating URLs and schemas. */
export class GovtechApi extends HttpApi.make("GovtechApi").add(SystemGroup) {}
