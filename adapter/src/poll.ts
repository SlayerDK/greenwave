import { observationTopic, type Observation } from "@greenwave/shared";
import { Cron } from "croner";
import { type Logger } from "pino";
import { TrafficError } from "./tomtom-schema";

export type ReadObservation = (routeId: string) => Promise<Observation>;

export type PollSummary =
  | { status: "skipped" }
  | { status: "done"; published: number; failed: number; ms: number };

type PollDeps = {
  cityId: string;
  routeIds: readonly string[];
  readObservation: ReadObservation;
  publish: (topic: string, payload: string) => Promise<void>;
  isConnected: () => boolean;
  logger: Logger;
};

export const createPoll = ({
  cityId,
  routeIds,
  readObservation,
  publish,
  isConnected,
  logger,
}: PollDeps) => {
  const logFailure = (routeId: string, error: unknown) => {
    if (!(error instanceof TrafficError))
      logger.error({ routeId, err: error }, "route failed");
    else if (error.code === "unauthorized")
      logger.error(
        { routeId },
        `${error.code}: ${error.message} (check TOMTOM_API_KEY)`,
      );
    else logger.warn({ routeId }, `${error.code}: ${error.message}`);
  };

  const runRoute = async (routeId: string) => {
    try {
      const observation = await readObservation(routeId);
      await publish(
        observationTopic(cityId, observation.routeId),
        JSON.stringify(observation),
      );
      logger.debug({ routeId, eventId: observation.eventId }, "published");

      return true;
    } catch (error) {
      logFailure(routeId, error);

      return false;
    }
  };

  return async (): Promise<PollSummary> => {
    if (!isConnected()) {
      logger.info("poll skipped: broker disconnected");

      return { status: "skipped" };
    }

    const start = performance.now();
    // Run in parallel, 13 timeouts of 8 s in a row would overrun the minute.
    const outcomes = await Promise.all(routeIds.map((id) => runRoute(id)));
    const published = outcomes.filter(Boolean).length;
    const summary = {
      published,
      failed: outcomes.length - published,
      ms: Math.round(performance.now() - start),
    };
    logger.info(summary, "poll");

    return { status: "done", ...summary };
  };
};

// We skip overlapping polls ourselves. croner's protect option re-checks a
// skipped run every 30 s and then starts a late catch-up poll.
export const schedulePolls = (
  poll: () => Promise<unknown>,
  { onSkip, onBug }: { onSkip: () => void; onBug: (error: unknown) => void },
) => {
  let polling = false;

  return new Cron("* * * * *", { catch: onBug }, async () => {
    if (polling) return onSkip();

    polling = true;
    try {
      await poll();
    } finally {
      polling = false;
    }
  });
};
