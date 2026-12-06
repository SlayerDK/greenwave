"use client";

import {
  TRAFFIC_LAYER_ID,
  trafficLineLayer,
} from "@/components/traffic/congestion-style";
import {
  type LineFeatureCollection,
  type TrafficBbox,
} from "@/lib/traffic/serialization";
import { type GeoJsonProperties } from "geojson";
import "mapbox-gl/dist/mapbox-gl.css";
import { type ReactNode } from "react";
import {
  Layer,
  Map,
  NavigationControl,
  ScaleControl,
  Source,
  type LngLatBoundsLike,
  type MapMouseEvent,
} from "react-map-gl/mapbox";

const FILL_PARENT = { width: "100%", height: "100%" };

const FALLBACK_VIEW = { longitude: 10.2039, latitude: 56.1629, zoom: 11 };

const toBounds = (bbox: TrafficBbox): LngLatBoundsLike => {
  const [west, south, east, north] = bbox;

  return [
    [west, south],
    [east, north],
  ];
};

const toInitialViewState = (bbox: TrafficBbox | undefined) =>
  bbox
    ? { bounds: toBounds(bbox), fitBoundsOptions: { padding: 48 } }
    : FALLBACK_VIEW;

const CLICK_TOLERANCE = 6;

export type MapHit = {
  properties: unknown;
  longitude: number;
  latitude: number;
};

// Query a small box around the click, since the lines are only a few px wide.
// Callers should match on properties. mapbox-gl runs parseInt on feature ids,
// so string ids and ids above Number.MAX_SAFE_INTEGER get mangled.
const toHit = (event: MapMouseEvent): MapHit | null => {
  const { x, y } = event.point;
  const [feature] = event.target.queryRenderedFeatures(
    [
      [x - CLICK_TOLERANCE, y - CLICK_TOLERANCE],
      [x + CLICK_TOLERANCE, y + CLICK_TOLERANCE],
    ],
    { layers: [TRAFFIC_LAYER_ID] },
  );
  if (!feature) return null;

  return {
    properties: feature.properties,
    longitude: event.lngLat.lng,
    latitude: event.lngLat.lat,
  };
};

export const TrafficLineMap = ({
  featureCollection,
  mapboxToken,
  onHit,
  children,
}: {
  featureCollection: LineFeatureCollection<GeoJsonProperties>;
  mapboxToken: string;
  onHit: (hit: MapHit | null) => void;
  children?: ReactNode;
}) => (
  <Map
    reuseMaps
    mapboxAccessToken={mapboxToken}
    mapStyle="mapbox://styles/mapbox/light-v11"
    initialViewState={toInitialViewState(featureCollection.bbox)}
    style={FILL_PARENT}
    onClick={(event) => onHit(toHit(event))}
  >
    <NavigationControl position="top-right" />
    <ScaleControl position="bottom-left" />

    <Source id="traffic" type="geojson" data={featureCollection}>
      <Layer {...trafficLineLayer} />
    </Source>

    {children}
  </Map>
);
