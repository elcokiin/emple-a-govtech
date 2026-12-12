import { apiRoutes } from "@govtech/domain/routes";
import { Health, Hello } from "@govtech/domain/hello";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import { afterAll, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";

const app = createWebHandler();
const send = (path: string, init?: RequestInit) =>
  app.handler(new Request(`http://localhost${path}`, init), Context.empty());

afterAll(async () => {
  await app.dispose();
});

describe("Govtech API", () => {
  it("serves the hello endpoint", async () => {
    const response = await send(apiRoutes.hello);

    expect(response.status).toBe(200);
    const hello = Schema.decodeUnknownSync(Hello)(await response.json());
    expect(hello.message).toBe("Hello from Effect HTTP");
  });

  it("serves the health endpoint", async () => {
    const response = await send(apiRoutes.health);

    expect(response.status).toBe(200);
    const health = Schema.decodeUnknownSync(Health)(await response.json());
    expect(health.status).toBe("ok");
  });

  it("returns 404 for an unknown route", async () => {
    const response = await send("/api/missing");

    expect(response.status).toBe(404);
  });

  it("answers CORS preflight requests", async () => {
    const response = await send(apiRoutes.hello, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:3000",
        "access-control-request-method": "GET",
      },
    });

    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toContain("GET");
    expect(response.headers.get("access-control-allow-credentials")).toBeNull();
  });
});
