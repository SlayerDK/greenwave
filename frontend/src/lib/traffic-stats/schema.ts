import { z } from "zod";

const positionSchema = z.tuple([z.number(), z.number()]);

export const positionsSchema = z.array(positionSchema).min(2);

const DAYS_OF_WEEK = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

const TIME_RANGE = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/;

// "07:45-08:00" -> minutes after midnight
const toSlotBounds = (range: string) => {
  const [, startHours, startMinutes, endHours, endMinutes] = TIME_RANGE.exec(
    range,
  ) ?? ["", "0", "0", "0", "0"];

  return {
    startMinute: Number(startHours) * 60 + Number(startMinutes),
    endMinute: Number(endHours) * 60 + Number(endMinutes),
  };
};

// read the times from timeRanges, the name is just free text like "6:00-6:30"
const timeSetSchema = z
  .object({
    "@id": z.number().int(),
    dayToTimeRanges: z
      .array(
        z.object({
          dayOfWeek: z.enum(DAYS_OF_WEEK),
          timeRanges: z.tuple([z.string().regex(TIME_RANGE)]),
        }),
      )
      .length(DAYS_OF_WEEK.length),
  })
  .refine(
    ({ dayToTimeRanges }) =>
      new Set(dayToTimeRanges.map(({ timeRanges }) => timeRanges[0])).size ===
      1,
    "A time set must cover the same hours on every day",
  )
  .transform(({ "@id": id, dayToTimeRanges }) => ({
    id,
    ...toSlotBounds(dayToTimeRanges[0].timeRanges[0]),
  }))
  .refine(
    ({ startMinute, endMinute }) => startMinute < endMinute,
    "A time set must end after it starts",
  );

const dateRangeSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  exclusions: z.array(z.iso.date()),
  excludedDaysOfWeek: z.array(z.enum(DAYS_OF_WEEK)).default([]),
});

export const PERCENTILE_COUNT = 19;

const summarySchema = z.object({
  timeSet: z.number().int(),
  distance: z.number().positive(),
  medianTravelTime: z.number().positive(),
  travelTimePercentiles: z
    .array(z.number().positive())
    .length(PERCENTILE_COUNT),
});

const metadataFeatureSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.null(),
  properties: z.object({
    jobName: z.string(),
    creationTime: z.iso.datetime(),
    routeName: z.string().min(1),
    zoneId: z.literal("Europe/Copenhagen"),
    dateRanges: z.tuple([dateRangeSchema]),
    timeSets: z.array(timeSetSchema).min(1),
    summaries: z.array(summarySchema).min(1),
  }),
});

const segmentResultSchema = z.object({
  timeSet: z.number().int(),
  harmonicAverageSpeed: z.number().positive(),
  sampleSize: z.number().int().positive(),
  // TomTom compares with the first slot (06:00-06:30), so it is 1.0 there
  travelTimeRatio: z.number().positive(),
});

// No segmentId, the number is too big for JSON.parse. newSegmentId is a
// string.
const segmentFeatureSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.object({
    type: z.literal("LineString"),
    coordinates: positionsSchema,
  }),
  properties: z.object({
    newSegmentId: z.string().min(1),
    streetName: z.string(),
    speedLimit: z.number().int().positive(),
    distance: z.number().positive(),
    segmentTimeResults: z.array(segmentResultSchema).min(1),
  }),
});

export const trafficStatsExportSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.tuple(
    [metadataFeatureSchema, segmentFeatureSchema],
    segmentFeatureSchema,
  ),
});

export type TrafficStatsExport = z.infer<typeof trafficStatsExportSchema>;
export type TrafficStatsTimeSet = z.infer<typeof timeSetSchema>;
export type TrafficStatsDateRange = z.infer<typeof dateRangeSchema>;
