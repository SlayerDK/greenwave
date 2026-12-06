import { type Route } from "next";

const DEFAULT_ROUTE = "/map";

// typedRoutes can't check a runtime string. This also stops open redirects,
// anything that isn't an internal path like "/x" goes to the map.
export const toInternalRoute = (value: string | undefined): Route => {
  if (!value?.startsWith("/") || value.startsWith("//")) return DEFAULT_ROUTE;

  return value as Route;
};
