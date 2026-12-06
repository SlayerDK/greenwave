import { type Cron } from "croner";
import { pino } from "pino";
import { z } from "zod";
import { adapterEnvSchema, CITY_ID } from "./env";
import { loadFixtureReader } from "./fixtures";
import { connectAdapter, type AdapterConnection } from "./mqtt";
import { createPoll, schedulePolls, type ReadObservation } from "./poll";
import { createTomTomReader } from "./tomtom";

const running: { connection?: AdapterConnection; job?: Cron } = {};
let stopping = false;

const shutdown = async () => {
  // close() hangs while the broker is down, so a second signal exits right away.
  if (stopping) process.exit(1);
  stopping = true;
  if (!running.connection) process.exit(0);

  running.job?.stop();
  await running.connection.close();
  process.exit(0);
};

process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());

const parsed = adapterEnvSchema.safeParse(process.env);
if (!parsed.success) {
  process.stderr.write(`${z.prettifyError(parsed.error)}\n`);
  process.exit(1);
}
const env = parsed.data;

const logger = pino({ level: env.LOG_LEVEL });

const exitOn =
  (msg: string, withStack = false) =>
  (error: unknown): never => {
    logger.fatal(
      withStack
        ? { err: error }
        : { error: error instanceof Error ? error.message : String(error) },
      msg,
    );
    process.exit(1);
  };

const readObservation: ReadObservation =
  env.ADAPTER_SOURCE === "tomtom"
    ? createTomTomReader({ apiKey: env.TOMTOM_API_KEY, cityId: CITY_ID })
    : await loadFixtureReader(env.ROUTE_IDS, { cityId: CITY_ID }).catch(
        exitOn("fixtures not loaded"),
      );

const connection = await connectAdapter({
  url: env.MQTT_URL,
  cityId: CITY_ID,
  password: env.MQTT_ADAPTER_PASSWORD,
  logger,
}).catch(exitOn("broker connection failed"));
running.connection = connection;

const poll = createPoll({
  cityId: CITY_ID,
  routeIds: env.ROUTE_IDS,
  readObservation,
  publish: connection.publish,
  isConnected: connection.isConnected,
  logger,
});

running.job = schedulePolls(poll, {
  onSkip: () => logger.warn("poll skipped: previous poll still running"),
  onBug: exitOn("poll crashed", true),
});

logger.info(
  {
    cityId: CITY_ID,
    source: env.ADAPTER_SOURCE,
    routes: env.ROUTE_IDS.length,
  },
  "started",
);
