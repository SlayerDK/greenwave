import { createPrismaClient } from "@greenwave/database";
import { Cron } from "croner";
import pino from "pino";
import { env } from "./env";
import { runForecast } from "./run-forecast";

const logger = pino({ level: env.LOG_LEVEL });
const prisma = createPrismaClient(env.DATABASE_URL);

// The callback has to return the promise, otherwise protect can't skip a run
// while the previous one is still going
const job = new Cron(
  "2,17,32,47 * * * *",
  {
    protect: () => logger.warn("previous forecast still running, skipping"),
    timezone: "UTC",
    catch: (error) => logger.error({ err: error }, "forecast run failed"),
  },
  () =>
    runForecast({
      prisma,
      logger,
      tauMinutes: env.FORECAST_TAU_MINUTES,
      historyDays: env.HISTORY_DAYS,
    }),
);

void job.trigger();

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    job.stop();
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}
