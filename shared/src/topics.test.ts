import { describe, expect, it } from "vitest";
import {
  ALL_STATES,
  ALL_STATUSES,
  cityOfStatusTopic,
  observationTopic,
  stateTopic,
  statusTopic,
} from "./topics";

describe("topics", () => {
  it("route and status topics", () => {
    expect(observationTopic("aarhus", "56634")).toBe(
      "greenwave/v1/aarhus/routes/56634/observations",
    );
    expect(stateTopic("aarhus", "56634")).toBe(
      "greenwave/v1/aarhus/routes/56634/state",
    );
    expect(statusTopic("aarhus")).toBe("greenwave/v1/aarhus/adapter/status");
  });

  it("wildcard filter", () => {
    expect(ALL_STATES).toBe("greenwave/v1/+/routes/+/state");
    expect(ALL_STATUSES).toBe("greenwave/v1/+/adapter/status");
  });

  it("city from status topic", () => {
    expect(cityOfStatusTopic(statusTopic("aarhus"))).toBe("aarhus");
  });
});
