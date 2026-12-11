import { Queue } from "bullmq";
import IORedis from "ioredis";
import type {
  CampaignButtonInput,
  CreditChannelDto,
} from "@business-expand/shared";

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

export interface CampaignDispatchJobPayload {
  merchantId: string;
  campaignId?: string;
  autoCampaignId?: string;
  channel: CreditChannelDto;
  merchantName: string;
  headerText?: string | null;
  footerText?: string | null;
  metaTemplateName?: string | null;
  mediaUrl?: string | null;
  buttons?: CampaignButtonInput[];
  recipients: Array<{
    messageLogId: string;
    customerId: string;
    customerName?: string | null;
    toPhone?: string | null;
    toEmail?: string | null;
    body: string;
  }>;
}

export interface DirectWhatsappJobPayload {
  merchantId: string;
  conversationId: string;
  whatsappMessageId: string;
  channel: "WHATSAPP_UTILITY" | "WHATSAPP_MARKETING";
  toPhone: string;
  body: string;
  mediaUrl?: string | null;
  useTemplate?: boolean;
  customerName?: string | null;
  storeName?: string;
}

let emailReportQueue: Queue<EmailReportJobPayload> | null = null;
let insightsQueue: Queue<{ merchantId: string }> | null = null;
let campaignQueue: Queue<CampaignDispatchJobPayload | DirectWhatsappJobPayload> | null =
  null;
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

async function ensureConnected(): Promise<IORedis | null> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return null;
  }
  try {
    const conn = getRedisConnection();
    if (conn.status === "wait") {
      await conn.connect();
    }
    return conn;
  } catch {
    return null;
  }
}

export async function enqueueEmailReportJob(
  payload: EmailReportJobPayload
): Promise<{ queuedInBullMq: boolean }> {
  const conn = await ensureConnected();
  if (!conn) return { queuedInBullMq: false };

  try {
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
  const conn = await ensureConnected();
  if (!conn) return { queuedInBullMq: false };

  try {
    if (!insightsQueue) {
      insightsQueue = new Queue<{ merchantId: string }>(
        QUEUES.INSIGHTS_ANALYZER,
        { connection: conn }
      );
    }
    await insightsQueue.add(
      "scan-merchant-insights",
      { merchantId },
      { removeOnComplete: 50, removeOnFail: 50 }
    );
    return { queuedInBullMq: true };
  } catch {
    return { queuedInBullMq: false };
  }
}

export async function enqueueCampaignDispatchJob(
  payload: CampaignDispatchJobPayload,
  delayMs = 0
): Promise<{ queuedInBullMq: boolean }> {
  const conn = await ensureConnected();
  if (!conn) return { queuedInBullMq: false };

  try {
    if (!campaignQueue) {
      campaignQueue = new Queue(QUEUES.CAMPAIGN_DISPATCH, { connection: conn });
    }
    await campaignQueue.add("dispatch-campaign-batch", payload, {
      delay: Math.max(0, delayMs),
      removeOnComplete: 100,
      removeOnFail: 100,
    });
    return { queuedInBullMq: true };
  } catch {
    return { queuedInBullMq: false };
  }
}

export async function enqueueDirectWhatsappJob(
  payload: DirectWhatsappJobPayload
): Promise<{ queuedInBullMq: boolean }> {
  const conn = await ensureConnected();
  if (!conn) return { queuedInBullMq: false };

  try {
    if (!campaignQueue) {
      campaignQueue = new Queue(QUEUES.CAMPAIGN_DISPATCH, { connection: conn });
    }
    await campaignQueue.add("dispatch-whatsapp-chat", payload, {
      removeOnComplete: 100,
      removeOnFail: 100,
    });
    return { queuedInBullMq: true };
  } catch {
    return { queuedInBullMq: false };
  }
}
