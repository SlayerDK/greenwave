import { createPrismaClient } from "@greenwave/database";
import pino from "pino";
import { readEnv } from "./env";
import { Metrics } from "./metrics";
import { startMqtt } from "./mqtt";

const env = readEnv();
const logger = pino({ level: env.LOG_LEVEL });
const prisma = createPrismaClient(env.DATABASE_URL);
const metrics = new Metrics(logger);
const metricsTimer = metrics.start();

const fatal = (error: unknown) => {
  logger.fatal({ err: error }, "fatal error, exiting");
  process.exit(1);
};

const connection = startMqtt({ env, prisma, logger, metrics, onFatal: fatal });

let stopping = false;

const shutdown = async () => {
  if (stopping) process.exit(1);
  stopping = true;

  clearInterval(metricsTimer);
  await connection.stop();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
