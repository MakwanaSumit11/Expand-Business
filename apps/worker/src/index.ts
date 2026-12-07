import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

export const QUEUES = {
  CAMPAIGN_DISPATCH: "campaign-dispatch",
  LIFECYCLE_CRON: "lifecycle-cron",
  INSIGHTS_ANALYZER: "insights-analyzer",
  EMAIL_REPORTS: "email-reports",
} as const;

export const campaignQueue = new Queue(QUEUES.CAMPAIGN_DISPATCH, { connection });

const campaignWorker = new Worker(
  QUEUES.CAMPAIGN_DISPATCH,
  async (job) => {
    console.log(`[worker] processing ${job.name}`, job.data);
    // Partner 2: integrate Meta WhatsApp Cloud API, SMS, and Email providers + CreditWallet deduction.
  },
  { connection }
);

campaignWorker.on("failed", (job, err) => {
  console.error(`[worker] job ${job?.id} failed:`, err.message);
});

console.log("[worker] BullMQ worker started for queues:", Object.values(QUEUES).join(", "));
