import {
  clickedSegmentSchema,
  findSegment,
} from "@/app/(app)/map/_lib/segment-lookup";
import { serializeRouteState } from "@/lib/traffic/serialization";
import { type RouteState } from "@greenwave/shared";
import { describe, expect, it } from "vitest";

const OBSERVED_AT = "2026-10-19T09:41:00Z";

const segment = (
  id: string,
  coordinates: [number, number][],
): RouteState["segments"][number] => ({
  id,
  lengthM: 10,
  currentSpeedKmh: 38,
  averageSpeedKmh: 35,
  typicalSpeedKmh: 35,
  relativeSpeedPct: 88,
  confidencePct: 100,
  coordinates,
  congestion: "free",
});

const { featureCollection } = serializeRouteState({
  eventId: `aarhus:56634:${OBSERVED_AT}`,
  schemaVersion: 1,
  source: "fixture",
  cityId: "aarhus",
  routeId: "56634",
  observedAt: OBSERVED_AT,
  route: {
    name: "Ringvejen sydgående",
    lengthM: 9637,
    travelTimeSec: 1017,
    typicalTravelTimeSec: 977,
    delaySec: 323,
    passable: true,
    congestedSince: null,
    slowerThanUsualSince: null,
  },
  segments: [
    segment("1170420026289651713", [
      [10.21815, 56.18899],
      [10.21801, 56.18894],
    ]),
    segment("1170420026289618945", [
      [10.21801, 56.18894],
      [10.21767, 56.18883],
    ]),
  ],
});

const { features } = featureCollection;

/**
 * What mapbox-gl actually hands back from `queryRenderedFeatures`: properties
 * are passed through untouched as `feature.tags`.
 */
const asMapboxReturnsIt = (feature: (typeof features)[number]) => ({
  properties: { ...feature.properties } as unknown,
});

describe("the click path", () => {
  it("round-trips every segment in the route", () => {
    const recovered = features.filter((feature) => {
      const parsed = clickedSegmentSchema.safeParse(
        asMapboxReturnsIt(feature).properties,
      );

      return (
        parsed.success &&
        findSegment(features, parsed.data.segmentIdStr) === feature
      );
    });

    expect(recovered).toHaveLength(2);
  });

  it("ignores a click that hit no feature", () => {
    expect(clickedSegmentSchema.safeParse(undefined).success).toBe(false);
    expect(clickedSegmentSchema.safeParse({}).success).toBe(false);
    expect(findSegment(features, "no-such-segment")).toBe(undefined);
  });
});
