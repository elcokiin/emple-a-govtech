import { describe, expect, it } from "vitest";
import { formatTimestamp, joinUrl } from "../src/index.ts";

describe("joinUrl", () => {
  it("joins a base and a path", () => {
    expect(joinUrl("https://api.example.com", "/api/hello")).toBe(
      "https://api.example.com/api/hello",
    );
  });

  it("avoids duplicate slashes", () => {
    expect(joinUrl("https://api.example.com/", "api/hello")).toBe(
      "https://api.example.com/api/hello",
    );
  });

  it("keeps relative paths relative to the current origin", () => {
    expect(joinUrl("", "api/hello")).toBe("/api/hello");
  });
});

describe("formatTimestamp", () => {
  it("returns the input when the date cannot be parsed", () => {
    expect(formatTimestamp("not-a-date")).toBe("not-a-date");
  });

  it("formats a valid ISO timestamp", () => {
    expect(formatTimestamp("2026-12-12T10:30:00.000Z", "en-US")).toContain("2026");
  });
});
