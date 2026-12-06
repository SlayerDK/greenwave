import "server-only";

import { prisma } from "@/lib/config/prisma";

export const trafficStatsQueries = {
  getDataset: () =>
    prisma.trafficStatsDataset.findFirst({
      orderBy: { importedAt: "desc" },
      include: {
        routes: {
          orderBy: { id: "asc" },
          include: { segments: { orderBy: { ordinal: "asc" } } },
        },
      },
    }),
};
