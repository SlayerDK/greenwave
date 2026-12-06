import { describe, expect, it } from "vitest";
import {
  dayTypeOf,
  localSlotOf,
  previousLocalDays,
  slotsUntilMidnight,
  startOfLocalDay,
} from "./slots";

describe("localSlotOf", () => {
  it("winter and summer time", () => {
    expect(localSlotOf(new Date("2026-12-01T23:59:00Z"))).toBe(3);
    expect(localSlotOf(new Date("2026-07-01T23:59:00Z"))).toBe(7);
  });
});

describe("dayTypeOf", () => {
  it("weekend before utc midnight", () => {
    expect(dayTypeOf(new Date("2026-11-27T23:30:00Z"))).toBe("weekend");
  });

  it("weekday before utc midnight", () => {
    expect(dayTypeOf(new Date("2026-11-29T23:30:00Z"))).toBe("weekday");
  });
});

describe("slotsUntilMidnight", () => {
  it("normal day", () => {
    expect(slotsUntilMidnight(new Date("2026-11-22T23:05:00Z"))).toHaveLength(
      95,
    );
  });

  it("clocks go back", () => {
    expect(slotsUntilMidnight(new Date("2026-10-24T22:05:00Z"))).toHaveLength(
      99,
    );
  });

  it("clocks go forward", () => {
    expect(slotsUntilMidnight(new Date("2027-03-27T23:05:00Z"))).toHaveLength(
      91,
    );
  });

  it("none after 23:45", () => {
    expect(slotsUntilMidnight(new Date("2026-11-23T22:50:00Z"))).toEqual([]);
  });
});

describe("local days", () => {
  it("midnight across dst", () => {
    expect(
      startOfLocalDay(new Date("2026-10-25T12:00:00Z")).toISOString(),
    ).toBe("2026-10-24T22:00:00.000Z");
  });

  it("complete days oldest first", () => {
    const days = previousLocalDays(new Date("2026-11-23T10:00:00Z"), 2);

    expect(days.map((day) => day.toISOString())).toEqual([
      "2026-11-20T23:00:00.000Z",
      "2026-11-21T23:00:00.000Z",
    ]);
  });
});
