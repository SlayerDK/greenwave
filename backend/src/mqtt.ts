import type { DatabaseClient } from "@greenwave/database";
import {
  observationTopic,
  STATE_TTL_SECONDS,
  stateTopic,
} from "@greenwave/shared";
import mqtt, { ErrorWithReasonCode } from "mqtt";
import type { Logger } from "pino";
import type { BackendEnv } from "./env";
import { createMessageHandler } from "./message-handler";
import type { Metrics } from "./metrics";
import { processObservation } from "./process-observation";

// Has to stay the same across restarts, or the broker drops the queued session.
const CLIENT_ID = "backend-1";

export const startMqtt = ({
  env,
  prisma,
  logger,
  metrics,
  onFatal,
}: {
  env: BackendEnv;
  prisma: DatabaseClient;
  logger: Logger;
  metrics: Metrics;
  onFatal: (error: unknown) => void;
}) => {
  const client = mqtt.connect(env.MQTT_URL, {
    manualConnect: true,
    protocolVersion: 5,
    clientId: CLIENT_ID,
    clean: false,
    properties: { sessionExpiryInterval: 3600, receiveMaximum: 32 },
    username: "backend",
    password: env.MQTT_BACKEND_PASSWORD,
  });

  const handler = createMessageHandler({
    processObservation: (observation) =>
      processObservation(prisma, observation),
    publishState: async (state) => {
      await client.publishAsync(
        stateTopic(state.cityId, state.routeId),
        JSON.stringify(state),
        {
          qos: 1,
          retain: true,
          properties: { messageExpiryInterval: STATE_TTL_SECONDS },
        },
      );
    },
    metrics,
    logger,
    onFatal,
  });
  // Set this before connect(). A resumed session replays its queue right after
  // CONNACK, and the default handler would ack those messages unprocessed.
  client.handleMessage = handler.handleMessage;

  // Subscribe again on every connect in case the session expired.
  client.on("connect", ({ sessionPresent }) => {
    logger.info({ clientId: CLIENT_ID, sessionPresent }, "connected");
    client
      .subscribeAsync(observationTopic("+", "+"), { qos: 1 })
      .catch(onFatal);
  });
  // A reason code means the broker refused us. MQTT.js stops reconnecting then,
  // so exit and let Compose restart the container.
  client.on("error", (error) => {
    if (error instanceof ErrorWithReasonCode) return onFatal(error);
    logger.error({ err: error }, "MQTT error");
  });
  client.on("offline", () => logger.warn("broker offline"));
  client.connect();

  return {
    // endAsync(true) would drop the PUBACKs still buffered on the socket.
    stop: async () => {
      await handler.stop();
      await client.endAsync();
    },
  };
};
