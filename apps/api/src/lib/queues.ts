import { Queue } from "bullmq";
import IORedis from "ioredis";

export const QUEUES = {
  CAMPAIGN_DISPATCH: "campaign-dispatch",
  LIFECYCLE_CRON: "lifecycle-cron",
  INSIGHTS_ANALYZER: "insights-analyzer",
  EMAIL_REPORTS: "email-reports",
} as const;

export interface EmailReportJobPayload {
  merchantId: string;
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
  requestedAt: string;
}

let emailReportQueue: Queue<EmailReportJobPayload> | null = null;
let insightsQueue: Queue<{ merchantId: string }> | null = null;
let sharedConnection: IORedis | null = null;

function getRedisConnection(): IORedis {
  if (!sharedConnection) {
    const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
    sharedConnection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    });
    sharedConnection.on("error", () => {
      // Handled gracefully by callers when Redis is offline in local/test runs
    });
  }
  return sharedConnection;
}

/**
 * Enqueues a summary email report job via BullMQ when Redis is available,
 * falling back cleanly in local/test environments without Redis.
 */
export async function enqueueEmailReportJob(
  payload: EmailReportJobPayload
): Promise<{ queuedInBullMq: boolean }> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return { queuedInBullMq: false };
  }

  try {
    const conn = getRedisConnection();
    if (conn.status === "wait") {
      await conn.connect();
    }
    if (!emailReportQueue) {
      emailReportQueue = new Queue<EmailReportJobPayload>(
        QUEUES.EMAIL_REPORTS,
        { connection: conn }
      );
    }
    await emailReportQueue.add("daily-summary-report", payload, {
      removeOnComplete: 50,
      removeOnFail: 50,
    });
    return { queuedInBullMq: true };
  } catch {
    return { queuedInBullMq: false };
  }
}

export async function enqueueInsightsScanJob(
  merchantId: string
): Promise<{ queuedInBullMq: boolean }> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return { queuedInBullMq: false };
  }

  try {
    const conn = getRedisConnection();
    if (conn.status === "wait") {
      await conn.connect();
    }
    if (!insightsQueue) {
      insightsQueue = new Queue<{ merchantId: string }>(
        QUEUES.INSIGHTS_ANALYZER,
        { connection: conn }
      );
    }
    await insightsQueue.add("scan-merchant-insights", { merchantId }, {
      removeOnComplete: 50,
      removeOnFail: 50,
    });
    return { queuedInBullMq: true };
  } catch {
    return { queuedInBullMq: false };
  }
}
