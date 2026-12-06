import { offlineStatus, onlineStatus, statusTopic } from "@greenwave/shared";
import { connectAsync } from "mqtt";
import { type Logger } from "pino";

export type AdapterConnection = {
  publish: (topic: string, payload: string) => Promise<void>;
  isConnected: () => boolean;
  // A clean disconnect doesn't fire the Last Will, so this publishes offline.
  close: () => Promise<void>;
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const connectAdapter = async ({
  url,
  cityId,
  password,
  logger,
}: {
  url: string;
  cityId: string;
  password: string;
  logger: Logger;
}): Promise<AdapterConnection> => {
  const clientId = `adapter-${cityId}`;
  const status = statusTopic(cityId);
  const retained = { qos: 1, retain: true } as const;

  const client = await connectAsync(url, {
    protocolVersion: 5,
    clientId,
    username: clientId,
    password,
    keepalive: 15,
    reconnectPeriod: 5_000,
    will: { topic: status, payload: offlineStatus(), ...retained },
  });

  client.on("error", (error) => logger.warn(errorMessage(error)));

  const publishOnline = async () => {
    try {
      await client.publishAsync(status, onlineStatus(), retained);
    } catch (error) {
      logger.warn(`status not published: ${errorMessage(error)}`);
    }
  };

  logger.info("connected");
  await publishOnline();

  // The Last Will may have fired while we were gone, so publish online again.
  client.on("connect", () => {
    logger.info("connected");
    void publishOnline();
  });
  client.on("reconnect", () => logger.debug("reconnecting"));
  client.on("offline", () => logger.warn("broker offline"));
  client.on("close", () => logger.warn("connection closed"));

  return {
    publish: async (topic, payload) => {
      await client.publishAsync(topic, payload, { qos: 1 });
    },
    isConnected: () => client.connected,
    close: async () => {
      await client.publishAsync(status, offlineStatus(), retained);
      await client.endAsync();
    },
  };
};
