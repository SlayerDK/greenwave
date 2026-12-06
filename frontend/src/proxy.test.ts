import { config } from "@/proxy";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

describe("proxy matcher", () => {
  it("matches app and api", () => {
    expect(unstable_doesMiddlewareMatch({ config, url: "/map" })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, url: "/api/forecast" })).toBe(
      true,
    );
  });
});
