import { z } from "zod";
import { CONGESTION_LEVELS } from "./congestion";
import {
  observationRouteSchema,
  observationSchema,
  observationSegmentSchema,
} from "./observation";

// safeExtend because extend() throws on a schema with a refine
export const stateSchema = observationSchema.safeExtend({
  route: observationRouteSchema.extend({
    congestedSince: z.iso.datetime().nullable(),
    slowerThanUsualSince: z.iso.datetime().nullable(),
  }),
  segments: z
    .array(
      observationSegmentSchema.extend({
        congestion: z.enum(CONGESTION_LEVELS),
      }),
    )
    .min(1),
});

export type RouteState = z.infer<typeof stateSchema>;
