import type { DatabaseClient } from "@greenwave/database";
import { createReadStream, type ReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { HISTORY_CSV_HEADER, parseHistoryLine } from "../src/history-csv";
import { runScript } from "./run-script";

const CITY_ID = "aarhus";
const BATCH_SIZE = 5_000;
const PROGRESS_STEP_PERCENT = 10;
const EXPORT_FILE = path.join(
  import.meta.dirname,
  "../../data/traffic-history/traffic-history.csv.gz",
);

type HistoryRow = ReturnType<typeof parseHistoryLine>;

async function* readDataLines(file: ReadStream) {
  const lines = createInterface({
    input: file.pipe(createGunzip()),
    crlfDelay: Infinity,
  });
  let isHeader = true;

  for await (const line of lines) {
    if (!isHeader) yield line;
    else if (line !== HISTORY_CSV_HEADER) {
      throw new Error("Unexpected CSV header");
    }
    isHeader = false;
  }
}

// skipDuplicates makes a re-run safe, and a recorder row can't overwrite a
// pipeline bucket
const insertBatch = async (prisma: DatabaseClient, rows: HistoryRow[]) => {
  const { count } = await prisma.trafficSegmentHistory.createMany({
    data: rows,
    skipDuplicates: true,
  });
  return count;
};

const importHistory = async (prisma: DatabaseClient) => {
  const { size } = await stat(EXPORT_FILE);
  const file = createReadStream(EXPORT_FILE);
  let read = 0;
  let inserted = 0;
  let batch: HistoryRow[] = [];
  let nextReportPercent = PROGRESS_STEP_PERCENT;

  console.info(`importing ${path.basename(EXPORT_FILE)}...`);
  for await (const line of readDataLines(file)) {
    batch.push(parseHistoryLine(line, CITY_ID));
    read += 1;
    if (batch.length === BATCH_SIZE) {
      inserted += await insertBatch(prisma, batch);
      batch = [];

      const percent = Math.floor((file.bytesRead / size) * 100);
      if (percent >= nextReportPercent) {
        console.info(`${percent}%: read ${read} rows, inserted ${inserted}`);
        nextReportPercent += PROGRESS_STEP_PERCENT;
      }
    }
  }
  inserted += await insertBatch(prisma, batch);

  console.info(
    `read ${read} rows, inserted ${inserted}, already present ${read - inserted}`,
  );
};

void runScript(importHistory);
