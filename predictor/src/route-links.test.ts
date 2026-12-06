import { describe, expect, it } from "vitest";
import { normaliseRouteName, proposeRouteLinks } from "./route-links";

describe("normaliseRouteName", () => {
  it("prefix case and spaces", () => {
    expect(normaliseRouteName("CW_AU_Randersvej   Sydgående ")).toBe(
      "randersvej sydgående",
    );
  });

  it("nfd vs nfc", () => {
    expect(normaliseRouteName("Sydgående")).toBe(
      normaliseRouteName("Sydgående"),
    );
  });
});

describe("proposeRouteLinks", () => {
  it("matches equal names only", () => {
    const [matched, unmatched] = proposeRouteLinks(
      [
        { id: "1", name: "CW_AU_Randersvej sydgående" },
        { id: "2", name: "Unknown vej" },
      ],
      [{ id: 7, name: "randersvej sydgående" }],
    );

    expect(matched.stats?.id).toBe(7);
    expect(unmatched.stats).toBeNull();
  });
});
