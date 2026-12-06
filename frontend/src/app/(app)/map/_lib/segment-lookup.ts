import { type TrafficFeatureCollection } from "@/lib/traffic/serialization";
import { z } from "zod";

export type Selection = {
  segmentIdStr: string;
  longitude: number;
  latitude: number;
};

export const clickedSegmentSchema = z.object({ segmentIdStr: z.string() });

export const findSegment = (
  features: TrafficFeatureCollection["features"],
  segmentIdStr: string,
) =>
  features.find((feature) => feature.properties.segmentIdStr === segmentIdStr);
