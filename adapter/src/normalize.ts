import {
  observationSchema,
  toEventId,
  type Observation,
} from "@greenwave/shared";
import {
  describeFirstIssue,
  TrafficError,
  type TomTomPoint,
  type TomTomRouteDetails,
} from "./tomtom-schema";

type Position = [longitude: number, latitude: number];

// GeoJSON wants [longitude, latitude], TomTom gives { latitude, longitude }.
const toPosition = ({ latitude, longitude }: TomTomPoint): Position => [
  longitude,
  latitude,
];

const toPositions = (points: TomTomPoint[]): Position[] =>
  points.map(toPosition);

// TomTom puts "CW_AU_" in front of the corridor route names.
const ROUTE_NAME_PREFIX = "CW_AU_";

const toRouteLabel = (routeName: string): string =>
  routeName.startsWith(ROUTE_NAME_PREFIX)
    ? routeName.slice(ROUTE_NAME_PREFIX.length)
    : routeName;

type ReadingContext = Pick<Observation, "cityId" | "observedAt" | "source">;

export const toObservation = (
  details: TomTomRouteDetails,
  { cityId, observedAt, source }: ReadingContext,
): Observation => {
  const routeId = String(details.routeId);
  const parsed = observationSchema.safeParse({
    eventId: toEventId(cityId, routeId, observedAt),
    schemaVersion: 1,
    source,
    cityId,
    routeId,
    observedAt,
    route: {
      name: toRouteLabel(details.routeName),
      lengthM: details.routeLength,
      travelTimeSec: details.travelTime,
      typicalTravelTimeSec: details.typicalTravelTime,
      delaySec: details.delayTime,
      passable: details.passable,
    },
    segments: details.detailedSegments.map((segment) => ({
      id: segment.segmentIdStr,
      lengthM: segment.segmentLength,
      currentSpeedKmh: segment.currentSpeed,
      averageSpeedKmh: segment.averageSpeed,
      typicalSpeedKmh: segment.typicalSpeed,
      relativeSpeedPct: segment.relativeSpeed,
      confidencePct: segment.confidence,
      coordinates: toPositions(segment.shape),
    })),
  } satisfies Observation);

  if (!parsed.success)
    throw new TrafficError(
      "invalid_response",
      502,
      describeFirstIssue(parsed.error),
    );

  return parsed.data;
};
