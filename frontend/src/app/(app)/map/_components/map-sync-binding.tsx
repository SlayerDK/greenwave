"use client";

import { type MapSync } from "@/app/(app)/map/_lib/map-sync";
import { useEffect } from "react";
import { useMap } from "react-map-gl/mapbox";

export const MapSyncBinding = ({ mapSync }: { mapSync: MapSync }) => {
  const { current } = useMap();

  useEffect(() => {
    if (!current) return;
    return mapSync.add(current.getMap());
  }, [current, mapSync]);

  return null;
};
