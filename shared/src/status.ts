import { z } from "zod";

export const adapterStatusSchema = z.object({
  status: z.enum(["online", "offline"]),
  at: z.iso.datetime(),
});

export type AdapterStatus = z.infer<typeof adapterStatusSchema>;

const statusMessage = (status: AdapterStatus["status"], at: Date) =>
  JSON.stringify({ status, at: at.toISOString() } satisfies AdapterStatus);

export const onlineStatus = (at = new Date()) => statusMessage("online", at);

// Also used as the Last Will. That one is built at start-up, so its `at` is the
// start time.
export const offlineStatus = (at = new Date()) => statusMessage("offline", at);
