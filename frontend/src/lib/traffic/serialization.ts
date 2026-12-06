import type { NetworkRouteFromDb } from "@/lib/traffic/queries";
import type { RouteState } from "@greenwave/shared";
import {
  adapterStatusSchema,
  cityOfStatusTopic,
  STATE_TTL_SECONDS,
  stateSchema,
  type CongestionLevel,
} from "@greenwave/shared";
import {
  type FeatureCollection,
  type LineString,
  type Position,
} from "geojson";

export type TrafficSegmentProperties = {
  segmentIdStr: string;
  routeId: number;
  congestion: CongestionLevel;
  currentSpeed: number;
  typicalSpeed: number;
  averageSpeed: number;
  relativeSpeed: number;
  segmentLength: number;
  confidence: number;
  // reading too old, or no forecast for this segment
  stale?: boolean;
};

// geojson's BBox can also have 6 numbers (with altitude), so only allow the 2D one
export type TrafficBbox = [
  west: number,
  south: number,
  east: number,
  north: number,
];

export type LineFeatureCollection<Properties> = Omit<
  FeatureCollection<LineString, Properties>,
  "bbox"
> & { bbox?: TrafficBbox };

export type TrafficFeatureCollection =
  LineFeatureCollection<TrafficSegmentProperties>;

export const computeBbox = (
  lines: readonly Position[][],
): TrafficBbox | undefined => {
  const positions = lines.flat();
  if (positions.length === 0) return undefined;

  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);

  return [
    Math.min(...longitudes),
    Math.min(...latitudes),
    Math.max(...longitudes),
    Math.max(...latitudes),
  ];
};

const unionBbox = (boxes: TrafficBbox[]): TrafficBbox | undefined => {
  const [first, ...rest] = boxes;
  if (!first) return undefined;

  return rest.reduce<TrafficBbox>(
    ([west, south, east, north], [w, s, e, n]) => [
      Math.min(west, w),
      Math.min(south, s),
      Math.max(east, e),
      Math.max(north, n),
    ],
    first,
  );
};

export const mergeFeatureCollections = (
  collections: readonly TrafficFeatureCollection[],
): TrafficFeatureCollection => ({
  type: "FeatureCollection",
  bbox: unionBbox(collections.flatMap(({ bbox }) => (bbox ? [bbox] : []))),
  features: collections.flatMap(({ features }) => features),
});

export type SerializedLiveRoute = {
  summary: {
    cityId: string;
    routeId: number;
    routeName: string;
    passable: boolean;
    routeLength: number;
    travelTime: number;
    typicalTravelTime: number;
    delayTime: number;
    observedAt: string;
    congestedSince: string | null;
    slowerThanUsualSince: string | null;
  };
  featureCollection: TrafficFeatureCollection;
};

export type LiveNetworkTraffic = { routes: SerializedLiveRoute[] };

const serializeLiveRoute = (
  row: NetworkRouteFromDb,
): SerializedLiveRoute | null => {
  if (!row.state) return null;
  const segments = row.segments.filter(
    (
      segment,
    ): segment is typeof segment & {
      state: NonNullable<typeof segment.state>;
    } => segment.state !== null,
  );

  return {
    summary: {
      cityId: row.cityId,
      routeId: Number(row.id),
      routeName: row.name,
      passable: row.state.passable,
      routeLength: row.lengthM,
      travelTime: row.state.travelTimeSec,
      typicalTravelTime: row.state.typicalTravelTimeSec,
      delayTime: row.state.delaySec,
      observedAt: row.state.observedAt.toISOString(),
      congestedSince: row.state.congestedSince?.toISOString() ?? null,
      slowerThanUsualSince:
        row.state.slowerThanUsualSince?.toISOString() ?? null,
    },
    featureCollection: {
      type: "FeatureCollection",
      bbox: computeBbox(
        segments.map((segment) => segment.coordinates as Position[]),
      ),
      features: segments.map((segment) => ({
        type: "Feature",
        id: segment.id,
        geometry: {
          type: "LineString",
          coordinates: segment.coordinates as Position[],
        },
        properties: {
          segmentIdStr: segment.id,
          routeId: Number(row.id),
          congestion: segment.state.congestion,
          currentSpeed: segment.state.currentSpeedKmh,
          typicalSpeed: segment.state.typicalSpeedKmh,
          averageSpeed: segment.state.averageSpeedKmh,
          relativeSpeed: segment.state.relativeSpeedPct,
          segmentLength: segment.lengthM,
          confidence: segment.state.confidencePct,
        },
      })),
    },
  };
};

export const serializeNetworkFromDb = (
  rows: readonly NetworkRouteFromDb[],
): LiveNetworkTraffic => ({
  routes: rows.flatMap((row) => {
    const route = serializeLiveRoute(row);
    return route ? [route] : [];
  }),
});

export const serializeRouteState = (state: RouteState): SerializedLiveRoute => {
  const routeId = Number(state.routeId);

  return {
    summary: {
      cityId: state.cityId,
      routeId,
      routeName: state.route.name,
      passable: state.route.passable,
      routeLength: state.route.lengthM,
      travelTime: state.route.travelTimeSec,
      typicalTravelTime: state.route.typicalTravelTimeSec,
      delayTime: state.route.delaySec,
      observedAt: new Date(state.observedAt).toISOString(),
      congestedSince: state.route.congestedSince
        ? new Date(state.route.congestedSince).toISOString()
        : null,
      slowerThanUsualSince: state.route.slowerThanUsualSince
        ? new Date(state.route.slowerThanUsualSince).toISOString()
        : null,
    },
    featureCollection: {
      type: "FeatureCollection",
      bbox: computeBbox(state.segments.map((segment) => segment.coordinates)),
      features: state.segments.map((segment) => ({
        type: "Feature",
        id: segment.id,
        geometry: { type: "LineString", coordinates: segment.coordinates },
        properties: {
          segmentIdStr: segment.id,
          routeId,
          congestion: segment.congestion,
          currentSpeed: segment.currentSpeedKmh,
          typicalSpeed: segment.typicalSpeedKmh,
          averageSpeed: segment.averageSpeedKmh,
          relativeSpeed: segment.relativeSpeedPct,
          segmentLength: segment.lengthM,
          confidence: segment.confidencePct,
        },
      })),
    },
  };
};

export const applyRouteState = (
  network: LiveNetworkTraffic,
  next: SerializedLiveRoute,
): LiveNetworkTraffic => {
  const isSameRoute = ({ summary }: SerializedLiveRoute) =>
    summary.cityId === next.summary.cityId &&
    summary.routeId === next.summary.routeId;

  const existing = network.routes.find(isSameRoute);
  if (!existing) return { routes: [...network.routes, next] };

  const isNewer =
    new Date(next.summary.observedAt) > new Date(existing.summary.observedAt);
  if (!isNewer) return network;

  return {
    routes: network.routes.map((route) => (isSameRoute(route) ? next : route)),
  };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

// null for anything invalid, e.g. the empty payload of a cleared retained topic
export const parseLiveMessage = (topic: string, text: string) => {
  const value = parseJson(text);

  if (topic.endsWith("/state")) {
    const state = stateSchema.safeParse(value);
    return state.success
      ? { kind: "state" as const, route: serializeRouteState(state.data) }
      : null;
  }

  const status = adapterStatusSchema.safeParse(value);
  return status.success
    ? {
        kind: "status" as const,
        cityId: cityOfStatusTopic(topic),
        offline: status.data.status === "offline",
      }
    : null;
};

export const updateOfflineCities = (
  cities: string[],
  cityId: string,
  offline: boolean,
) => {
  if (cities.includes(cityId) === offline) return cities;

  return offline
    ? [...cities, cityId]
    : cities.filter((city) => city !== cityId);
};

export const isRouteStale = (observedAt: string, now: number) =>
  now - new Date(observedAt).getTime() > STATE_TTL_SECONDS * 1000;

// a string so it only changes when a route goes stale, otherwise every clock
// tick would re-upload all segments to mapbox
export const staleRouteKey = (
  routes: readonly SerializedLiveRoute[],
  now: number,
) =>
  routes
    .filter(({ summary }) => isRouteStale(summary.observedAt, now))
    .map(({ summary }) => summary.routeId)
    .join(",");

export const toLiveFeatureCollection = (
  routes: readonly SerializedLiveRoute[],
  staleKey: string,
) => {
  const staleRouteIds = new Set(
    staleKey.split(",").filter(Boolean).map(Number),
  );

  return mergeFeatureCollections(
    routes.map(({ summary, featureCollection }) => ({
      ...featureCollection,
      features: featureCollection.features.map((feature) => ({
        ...feature,
        properties: {
          ...feature.properties,
          stale: staleRouteIds.has(summary.routeId),
        },
      })),
    })),
  );
};
