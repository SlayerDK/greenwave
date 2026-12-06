"use client";

import dynamic from "next/dynamic";

// mapbox-gl needs `window`. Next only allows ssr: false in a client component.
export const TrafficMap = dynamic(
  () =>
    import("@/app/(app)/map/_components/traffic-map").then((m) => m.TrafficMap),
  {
    ssr: false,
    loading: () => <div className="size-full animate-pulse bg-muted" />,
  },
);
