import { toInternalRoute } from "@/lib/utils/routes";
import { describe, expect, it } from "vitest";

describe("toInternalRoute", () => {
  it("keeps an internal path", () => {
    expect(toInternalRoute("/history")).toBe("/history");
  });

  it("falls back to the map for external urls", () => {
    expect(toInternalRoute("https://evil.example")).toBe("/map");
  });

  it("falls back to the map for protocol-relative urls", () => {
    expect(toInternalRoute("//evil.example")).toBe("/map");
  });

  it("falls back to the map when missing", () => {
    expect(toInternalRoute(undefined)).toBe("/map");
  });
});
