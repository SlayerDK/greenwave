import { describe, expect, it } from "vitest";
import { buildProfiles, segmentKey, type ProfileRow } from "./profile";
import { forecastSegment } from "./run-forecast";

const NOW = new Date("2026-11-23T09:02:00Z");
const SLOTS = [
  new Date("2026-11-23T09:15:00Z"),
  new Date("2026-11-23T15:00:00Z"),
];

const row = (slot: number, kmh: number, rel: number): ProfileRow => ({
  routeId: "1",
  segmentId: "a",
  dayType: "weekday",
  slot,
  kmh,
  rel,
  maxKmh: 60,
  maxRel: 100,
  days: 3,
});

const profile = buildProfiles([
  row(40, 50, 90),
  row(41, 50, 90),
  row(64, 30, 60),
]).get(segmentKey("1", "a"));
if (!profile) throw new Error("no profile");

const run = (current: { kmh: number; rel: number } | null) => {
  const sources = { cell: 0, pooled: 0, trafficStats: 0, mean: 0 };
  const result = forecastSegment({
    profile,
    shape: undefined,
    current,
    now: NOW,
    slotStarts: SLOTS,
    tauMinutes: 60,
    sources,
  });

  return { ...result, sources };
};

describe("forecastSegment", () => {
  it("follows profile over horizon", () => {
    const { relativeSpeedPcts, speedsKmh } = run(null);

    expect(relativeSpeedPcts).toEqual([90, 60]);
    expect(speedsKmh).toEqual([50, 30]);
  });

  it("deviation fades", () => {
    const { speedsKmh } = run({ kmh: 30, rel: 54 });

    expect(speedsKmh).toEqual([34, 30]);
  });

  it("counts fallback levels", () => {
    expect(run(null).sources).toEqual({
      cell: 2,
      pooled: 0,
      trafficStats: 0,
      mean: 0,
    });
  });
});
