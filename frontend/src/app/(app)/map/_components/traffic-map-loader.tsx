"use client";

import dynamic from "next/dynamic";

/**
 * `ssr: false` has to be declared from a client component — Next rejects it in
 * a server one. `mapbox-gl` reaches for `window` as it loads.
 */
export const TrafficMap = dynamic(
  () =>
    import("@/app/(app)/map/_components/traffic-map").then((m) => m.TrafficMap),
  {
    ssr: false,
    loading: () => <div className="size-full animate-pulse bg-muted" />,
  },
);
