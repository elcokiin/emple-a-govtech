import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { Hello } from "../src/hello.ts";

describe("Hello", () => {
  it("decodes the wire shape into the schema class", () => {
    const hello = Schema.decodeUnknownSync(Hello)({
      message: "Hello from Effect HTTP",
      timestamp: "2026-12-12T00:00:00.000Z",
    });

    expect(hello).toBeInstanceOf(Hello);
    expect(hello.message).toBe("Hello from Effect HTTP");
  });

  it("rejects a payload without a timestamp", () => {
    expect(() => Schema.decodeUnknownSync(Hello)({ message: "Hello" })).toThrow();
  });
});
