import { describe, expect, expectTypeOf, it } from "vitest";
import {
  classifyCongestion,
  type CONGESTION_LEVELS,
  type CongestionLevel,
} from "./congestion";

describe("classifyCongestion", () => {
  it("thresholds", () => {
    const at = (relativeSpeed: number) =>
      classifyCongestion({ currentSpeed: 30, relativeSpeed });

    expect([0, 49, 50, 74, 75, 89, 90].map(at)).toEqual([
      "heavy",
      "heavy",
      "moderate",
      "moderate",
      "light",
      "light",
      "free",
    ]);
  });

  it("closed road", () => {
    expect(classifyCongestion({ currentSpeed: 0, relativeSpeed: 100 })).toBe(
      "closed",
    );
  });

  it("level type matches list", () => {
    expectTypeOf<CongestionLevel>().toEqualTypeOf<
      (typeof CONGESTION_LEVELS)[number]
    >();
  });
});
