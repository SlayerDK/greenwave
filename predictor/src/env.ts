import { z } from "zod";

export const env = z
  .object({
    DATABASE_URL: z.url(),
    FORECAST_TAU_MINUTES: z.coerce.number().int().positive().default(15),
    HISTORY_DAYS: z.coerce.number().int().positive().default(28),
    LOG_LEVEL: z.string().default("info"),
  })
  .parse(process.env);
