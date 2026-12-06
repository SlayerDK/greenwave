import { type CongestionLevel } from "@greenwave/shared";
import { type LayerProps } from "react-map-gl/mapbox";

export const TRAFFIC_LAYER_ID = "traffic-segments";

// Hex colours because Mapbox can't parse the oklch() colours used in the CSS.
export const CONGESTION_STYLE = [
  { level: "closed", color: "#7f1d1d", label: "Closed" },
  { level: "heavy", color: "#dc2626", label: "Heavy" },
  { level: "moderate", color: "#f97316", label: "Moderate" },
  { level: "light", color: "#facc15", label: "Light" },
  { level: "free", color: "#22c55e", label: "Free flow" },
] as const satisfies readonly {
  level: CongestionLevel;
  label: string;
  color: string;
}[];

export type CongestionStyle = (typeof CONGESTION_STYLE)[number];

const UNKNOWN_COLOR = "#94a3b8";

export const STALE_STYLE = { color: "#6b7280", label: "No recent data" };

export const congestionLabel = (level: CongestionLevel): string =>
  CONGESTION_STYLE.find((entry) => entry.level === level)?.label ?? "Unknown";

export const trafficLineLayer: LayerProps = {
  id: TRAFFIC_LAYER_ID,
  type: "line",
  layout: { "line-cap": "round", "line-join": "round" },
  paint: {
    // history features have no "stale" property, so default to false
    "line-color": [
      "case",
      ["boolean", ["get", "stale"], false],
      STALE_STYLE.color,
      [
        "match",
        ["get", "congestion"],
        ...CONGESTION_STYLE.flatMap(({ level, color }) => [level, color]),
        UNKNOWN_COLOR,
      ],
    ],
    "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 6],
    // Shift each line to the right of its direction so both directions of a
    // road are visible
    "line-offset": ["interpolate", ["linear"], ["zoom"], 10, 1, 15, 3],
    "line-opacity": 0.9,
  },
};
