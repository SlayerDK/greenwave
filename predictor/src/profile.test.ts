import { describe, expect, it } from "vitest";
import {
  buildProfiles,
  buildRouteShape,
  resolveProfile,
  segmentKey,
  type ProfileRow,
  type SegmentProfile,
} from "./profile";

const row = (overrides: Partial<ProfileRow>): ProfileRow => ({
  routeId: "1",
  segmentId: "a",
  dayType: "weekday",
  slot: 40,
  rel: 80,
  kmh: 40,
  maxRel: 100,
  maxKmh: 50,
  days: 3,
  ...overrides,
});

const profileOf = (rows: ProfileRow[]): SegmentProfile => {
  const profile = buildProfiles(rows).get(segmentKey("1", "a"));
  if (!profile) throw new Error("no profile");
  return profile;
};

const shape = buildRouteShape({
  slotStartMinutes: [360, 600, 660],
  slotEndMinutes: [600, 660, 1080],
  medianTravelTimes: [100, 200, 300],
});

describe("resolveProfile", () => {
  it("enough days", () => {
    expect(
      resolveProfile(profileOf([row({})]), "weekday", 40, shape),
    ).toMatchObject({ rel: 80, kmh: 40, source: "cell" });
  });

  it("thin cell pools day types", () => {
    const profile = profileOf([
      row({ days: 2, rel: 60, kmh: 30 }),
      row({ dayType: "weekend", days: 2, rel: 100, kmh: 50 }),
    ]);

    expect(resolveProfile(profile, "weekday", 40, shape)).toMatchObject({
      rel: 80,
      kmh: 40,
      source: "pooled",
    });
  });

  it("traffic stats shape when thin", () => {
    const profile = profileOf([row({ days: 2, slot: 10, rel: 80, kmh: 40 })]);
    const result = resolveProfile(profile, "weekday", 40, shape);

    expect(result.source).toBe("trafficStats");
    expect(result.kmh).toBeCloseTo(40);
  });

  it("mean outside traffic stats hours", () => {
    const profile = profileOf([row({ days: 2, slot: 10 })]);

    expect(resolveProfile(profile, "weekday", 76, shape).source).toBe("mean");
  });

  it("mean without route link", () => {
    const profile = profileOf([row({ days: 2, slot: 10 })]);

    expect(resolveProfile(profile, "weekday", 40, undefined).source).toBe(
      "mean",
    );
  });

  it("no history", () => {
    expect(buildProfiles([]).get(segmentKey("1", "a"))).toBeUndefined();
  });

  it("each day counts once", () => {
    const profile = profileOf([
      row({ days: 1, slot: 10, kmh: 10, rel: 10 }),
      row({ days: 2, slot: 11, kmh: 40, rel: 40 }),
    ]);

    expect(resolveProfile(profile, "weekday", 76, undefined).kmh).toBe(30);
  });

  it("max over all days", () => {
    const profile = profileOf([
      row({ slot: 10, maxKmh: 45, maxRel: 90 }),
      row({ slot: 11, maxKmh: 70, maxRel: 95 }),
    ]);

    expect(profile.maxKmh).toBe(70);
    expect(profile.maxRel).toBe(95);
  });
});

describe("buildRouteShape", () => {
  it("uneven slots", () => {
    expect(shape(24)).toBeCloseTo(2);
    expect(shape(40)).toBeCloseTo(1);
    expect(shape(44)).toBeCloseTo(2 / 3);
  });

  it("outside export", () => {
    expect(shape(76)).toBeNull();
  });
});
