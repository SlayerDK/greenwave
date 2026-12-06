import { type Route } from "next";

const DEFAULT_ROUTE = "/map";

export const toInternalRoute = (value: string | undefined): Route => {
  if (!value?.startsWith("/") || value.startsWith("//")) return DEFAULT_ROUTE;

  return value as Route;
};
