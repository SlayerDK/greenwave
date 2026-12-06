// export names can be decomposed unicode, live names can have the CW_AU_ prefix
export const normaliseRouteName = (name: string) =>
  name
    .normalize("NFC")
    .replace(/^CW_AU_/i, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const proposeRouteLinks = (
  liveRoutes: readonly { id: string; name: string }[],
  statsRoutes: readonly { id: number; name: string }[],
) => {
  const statsByName = new Map(
    statsRoutes.map((route) => [normaliseRouteName(route.name), route]),
  );

  return liveRoutes.map((route) => ({
    routeId: route.id,
    liveName: route.name,
    stats: statsByName.get(normaliseRouteName(route.name)) ?? null,
  }));
};
