import fs from "node:fs";
import path from "node:path";
import {
  dispatchDailySummaryEmail,
  prisma,
  scanSmartInsightsForMerchant,
  type DailySummaryEmailPayload,
} from "@business-expand/db";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

function loadRootEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../../.env"),
  ];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
    break;
  }
}

loadRootEnv();

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

let lastRedisErrAt = 0;
connection.on("error", (err: Error & { code?: string }) => {
  const now = Date.now();
  if (now - lastRedisErrAt < 10_000) return;
  lastRedisErrAt = now;
  const detail = err.message || err.code || "ECONNREFUSED";
  console.error(
    `[worker:redis] Cannot connect to ${redisUrl} (${detail}). Start Docker Desktop and run: docker compose up -d redis`
  );
});

export const QUEUES = {
  CAMPAIGN_DISPATCH: "campaign-dispatch",
  LIFECYCLE_CRON: "lifecycle-cron",
  INSIGHTS_ANALYZER: "insights-analyzer",
  EMAIL_REPORTS: "email-reports",
} as const;

export const campaignQueue = new Queue(QUEUES.CAMPAIGN_DISPATCH, { connection });
export const insightsQueue = new Queue(QUEUES.INSIGHTS_ANALYZER, { connection });
export const emailReportsQueue = new Queue(QUEUES.EMAIL_REPORTS, { connection });

const campaignWorker = new Worker(
  QUEUES.CAMPAIGN_DISPATCH,
  async (job) => {
    console.log(`[worker] processing ${job.name}`, job.data);
  },
  { connection }
);

// BE-11: Smart Insights scanner worker (per-merchant or all-merchants sweep)
const insightsWorker = new Worker(
  QUEUES.INSIGHTS_ANALYZER,
  async (job) => {
    const data = (job.data ?? {}) as { merchantId?: string };
    if (data.merchantId) {
      const created = await scanSmartInsightsForMerchant(prisma, data.merchantId);
      console.log(
        `[worker:insights] scanned merchant=${data.merchantId}, created=${created.length}`
      );
      return;
    }

    const merchants = await prisma.merchant.findMany({ select: { id: true } });
    let totalCreated = 0;
    for (const m of merchants) {
      const created = await scanSmartInsightsForMerchant(prisma, m.id);
      totalCreated += created.length;
    }
    console.log(
      `[worker:insights] scanned ${merchants.length} merchants, created=${totalCreated}`
    );
  },
  { connection }
);

// BE-12: Summary Email Report dispatcher worker
const emailReportWorker = new Worker(
  QUEUES.EMAIL_REPORTS,
  async (job) => {
    const data = job.data as DailySummaryEmailPayload;
    await dispatchDailySummaryEmail(data);
  },
  { connection }
);

for (const w of [campaignWorker, insightsWorker, emailReportWorker]) {
  w.on("failed", (job, err) => {
    console.error(`[worker:${w.name}] job ${job?.id} failed:`, err.message);
  });
}

// Schedule repeating Smart Insights sweep every 6 hours when worker runs
void insightsQueue
  .add(
    "scheduled-insights-sweep",
    {},
    {
      repeat: { every: 6 * 60 * 60 * 1000 },
      jobId: "scheduled-insights-sweep",
    }
  )
  .catch((err: Error) => {
    console.error("[worker:insights] failed to schedule repeat sweep:", err.message);
  });

console.log(
  "[worker] BullMQ worker started for queues:",
  Object.values(QUEUES).join(", ")
);
