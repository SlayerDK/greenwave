import {
  observationSchema,
  type Observation,
  type RouteState,
} from "@greenwave/shared";
import type { IPublishPacket } from "mqtt";
import type { Logger } from "pino";
import type { Metrics } from "./metrics";
import type { ProcessResult } from "./process-observation";

type HandlerDeps = {
  processObservation: (observation: Observation) => Promise<ProcessResult>;
  publishState: (state: RouteState) => Promise<void>;
  metrics: Metrics;
  logger: Logger;
  onFatal: (error: unknown) => void;
};

type Packet = Pick<IPublishPacket, "topic" | "payload">;

type Done = (error?: Error) => void;

export const createMessageHandler = ({
  processObservation,
  publishState,
  metrics,
  logger,
  onFatal,
}: HandlerDeps) => {
  let stopping = false;
  let inFlight = Promise.resolve();

  const parse = ({ topic, payload }: Packet) => {
    let json: unknown;
    try {
      json = JSON.parse(payload.toString());
    } catch {
      metrics.invalidMessage();
      logger.warn({ topic }, "invalid JSON observation");

      return undefined;
    }

    const parsed = observationSchema.safeParse(json);
    if (!parsed.success) {
      metrics.invalidMessage();
      logger.warn(
        { topic, issue: parsed.error.issues[0] },
        "invalid observation",
      );

      return undefined;
    }

    return parsed.data;
  };

  const handle = async (packet: Packet, done: Done) => {
    const observation = parse(packet);
    if (!observation) return done();

    logger.debug({ eventId: observation.eventId }, "processing observation");
    const result = await processObservation(observation);
    if (result.status === "duplicate") metrics.duplicateMessage();
    else
      metrics.processedMessage(Date.now() - Date.parse(observation.observedAt));

    if (result.status === "current")
      publishState(result.state).then(
        () => metrics.publishedMessage(),
        onFatal,
      );
    done();
  };

  return {
    handleMessage: (packet: Packet, done: Done) => {
      if (stopping) return done(new Error("backend stopping"));

      inFlight = handle(packet, done).catch(onFatal);
    },
    stop: async () => {
      stopping = true;
      await inFlight;
    },
  };
};
