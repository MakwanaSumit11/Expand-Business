import { prisma, scanSmartInsightsForMerchant } from "@business-expand/db";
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
    const data = job.data as {
      merchantName: string;
      recipientEmail: string;
      currency: string;
      yesterday: {
        sales: number;
        orders: number;
        customers: number;
        rewardsRedeemed: number;
      };
      capturePercent30d: number;
    };

    const subject = `${data.merchantName} — Daily Business Summary`;
    const html = `
      <h2>${data.merchantName} Daily Summary</h2>
      <p><strong>Yesterday's Sales:</strong> ${data.currency} ${data.yesterday.sales}</p>
      <p><strong>Orders:</strong> ${data.yesterday.orders}</p>
      <p><strong>Customers:</strong> ${data.yesterday.customers}</p>
      <p><strong>Rewards Redeemed:</strong> ${data.yesterday.rewardsRedeemed}</p>
      <p><strong>30-day Mobile Capture Rate:</strong> ${data.capturePercent30d}%</p>
    `.trim();

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? "reports@expandbusiness.local",
          to: [data.recipientEmail],
          subject,
          html,
        }),
      });
      if (!res.ok) {
        throw new Error(`Resend API error (${res.status})`);
      }
      console.log(`[worker:email-reports] sent report to ${data.recipientEmail} via Resend`);
      return;
    }

    console.log(
      `[worker:email-reports] (sandbox) dispatched "${subject}" to ${data.recipientEmail}`,
      data.yesterday
    );
  },
  { connection }
);

for (const w of [campaignWorker, insightsWorker, emailReportWorker]) {
  w.on("failed", (job, err) => {
    console.error(`[worker:${w.name}] job ${job?.id} failed:`, err.message);
  });
}

// Schedule repeating Smart Insights sweep every 6 hours when worker runs
void insightsQueue.add(
  "scheduled-insights-sweep",
  {},
  {
    repeat: { every: 6 * 60 * 60 * 1000 },
    jobId: "scheduled-insights-sweep",
  }
);

console.log(
  "[worker] BullMQ worker started for queues:",
  Object.values(QUEUES).join(", ")
);
