import { toInternalRoute } from "@/lib/utils/routes";
import { describe, expect, it } from "vitest";

describe("toInternalRoute", () => {
  it("internal path", () => {
    expect(toInternalRoute("/history")).toBe("/history");
  });

  it("external url", () => {
    expect(toInternalRoute("https://evil.example")).toBe("/map");
  });

  it("protocol-relative url", () => {
    expect(toInternalRoute("//evil.example")).toBe("/map");
  });

  it("undefined goes to map", () => {
    expect(toInternalRoute(undefined)).toBe("/map");
  });
});
