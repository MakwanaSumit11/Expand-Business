import fs from "node:fs";
import path from "node:path";
import {
  deductCreditsAtomic,
  InsufficientCreditsError,
  prisma,
  refundCreditsAtomic,
  scanSmartInsightsForMerchant,
} from "@business-expand/db";
import {
  renderCampaignTemplate,
  type CampaignButtonInput,
  type CreditChannelDto,
} from "@business-expand/shared";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { dispatchMessageThroughProvider } from "./providers/index.js";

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
export const lifecycleQueue = new Queue(QUEUES.LIFECYCLE_CRON, { connection });
export const insightsQueue = new Queue(QUEUES.INSIGHTS_ANALYZER, { connection });
export const emailReportsQueue = new Queue(QUEUES.EMAIL_REPORTS, { connection });

interface CampaignBatchData {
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
    headerText?: string | null;
    footerText?: string | null;
    body: string;
  }>;
}

interface DirectWhatsappData {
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

async function recordWhatsappChatMessage(params: {
  merchantId: string;
  customerId: string;
  body: string;
  headerText?: string | null;
  footerText?: string | null;
  mediaUrl?: string | null;
  buttons?: CampaignButtonInput[];
  providerMsgId: string;
}): Promise<void> {
  try {
    const now = new Date();
    const conversation = await prisma.whatsappConversation.upsert({
      where: {
        merchantId_customerId: {
          merchantId: params.merchantId,
          customerId: params.customerId,
        },
      },
      create: {
        merchantId: params.merchantId,
        customerId: params.customerId,
        lastMessageAt: now,
        unreadCount: 0,
      },
      update: {
        lastMessageAt: now,
      },
    });
    await prisma.whatsappMessage.create({
      data: {
        conversationId: conversation.id,
        direction: "OUTBOUND",
        body: params.body,
        headerText: params.headerText || null,
        footerText: params.footerText || null,
        mediaUrl: params.mediaUrl || null,
        buttons: params.buttons ?? [],
        providerMsgId: params.providerMsgId,
      },
    });
  } catch (err) {
    console.error("[worker:whatsapp-chat] Failed to log outbound message:", err);
  }
}

// BE-14 / BE-15 / BE-17: Campaign batch & direct WhatsApp chat dispatch worker
const campaignWorker = new Worker(
  QUEUES.CAMPAIGN_DISPATCH,
  async (job) => {
    if (job.name === "dispatch-whatsapp-chat") {
      const data = job.data as DirectWhatsappData;
      const result = await dispatchMessageThroughProvider({
        channel: data.channel,
        toPhone: data.toPhone,
        body: data.body,
        mediaUrl: data.mediaUrl,
        useTemplate: data.useTemplate,
        customerName: data.customerName,
        storeName: data.storeName,
      });
      if (result.success) {
        await prisma.whatsappMessage.update({
          where: { id: data.whatsappMessageId },
          data: { providerMsgId: result.providerMsgId },
        });
      } else {
        await refundCreditsAtomic(data.merchantId, data.channel, 1, "REFUND");
      }
      return;
    }

    const batch = job.data as CampaignBatchData;
    const isWhatsappCampaign =
      batch.channel === "WHATSAPP_MARKETING" ||
      batch.channel === "WHATSAPP_UTILITY";
    for (const recipient of batch.recipients) {
      const headerText = recipient.headerText ?? batch.headerText ?? null;
      const footerText = recipient.footerText ?? batch.footerText ?? null;
      const res = await dispatchMessageThroughProvider({
        channel: batch.channel,
        toPhone: recipient.toPhone,
        toEmail: recipient.toEmail,
        subject: headerText || `${batch.merchantName} — Special Update`,
        body: recipient.body,
        headerText,
        footerText,
        metaTemplateName: batch.metaTemplateName,
        mediaUrl: batch.mediaUrl,
        buttons: batch.buttons,
        useTemplate: isWhatsappCampaign,
        customerName: recipient.customerName,
        storeName: batch.merchantName,
      });

      if (res.success) {
        await prisma.messageLog.update({
          where: { id: recipient.messageLogId },
          data: {
            status: "SENT",
            providerMsgId: res.providerMsgId,
            sentAt: new Date(),
          },
        });
        if (isWhatsappCampaign) {
          await recordWhatsappChatMessage({
            merchantId: batch.merchantId,
            customerId: recipient.customerId,
            body: recipient.body,
            headerText,
            footerText,
            mediaUrl: batch.mediaUrl,
            buttons: batch.buttons,
            providerMsgId: res.providerMsgId,
          });
        }
      } else {
        await prisma.messageLog.update({
          where: { id: recipient.messageLogId },
          data: {
            status: "FAILED",
            errorMessage: res.errorMessage ?? "Delivery failed",
          },
        });
        await refundCreditsAtomic(batch.merchantId, batch.channel, 1, "REFUND");
      }
    }

    if (batch.campaignId) {
      await prisma.campaign.update({
        where: { id: batch.campaignId },
        data: { status: "COMPLETED" },
      });
    }
  },
  { connection }
);

// BE-16: Daily lifecycle cron worker (BIRTHDAY, ANNIVERSARY, WIN_BACK)
const lifecycleWorker = new Worker(
  QUEUES.LIFECYCLE_CRON,
  async () => {
    const now = new Date();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    const activeFlows = await prisma.autoCampaign.findMany({
      where: {
        isActive: true,
        trigger: { in: ["BIRTHDAY", "ANNIVERSARY", "WIN_BACK", "CUSTOM"] },
      },
      include: {
        merchant: { select: { id: true, name: true, slug: true, currency: true } },
      },
    });

    for (const flow of activeFlows) {
      const customers = await prisma.customer.findMany({
        where: { merchantId: flow.merchantId },
      });

      for (const customer of customers) {
        let matches = false;
        if (flow.trigger === "BIRTHDAY" && customer.birthday) {
          matches =
            customer.birthday.getMonth() === todayMonth &&
            customer.birthday.getDate() === todayDate;
        } else if (flow.trigger === "ANNIVERSARY" && customer.anniversary) {
          matches =
            customer.anniversary.getMonth() === todayMonth &&
            customer.anniversary.getDate() === todayDate;
        } else if (
          (flow.trigger === "WIN_BACK" ||
            (flow.trigger === "CUSTOM" && flow.inactivityDays != null)) &&
          customer.lastVisitAt
        ) {
          const days = flow.inactivityDays ?? 45;
          const cutoff = new Date(now);
          cutoff.setDate(cutoff.getDate() - days);
          matches = customer.lastVisitAt <= cutoff;
        }

        if (!matches) continue;
        if (flow.channel === "EMAIL" && !customer.email) continue;
        if (flow.channel !== "EMAIL" && !customer.isPhoneValid) continue;

        // Avoid re-sending the same auto-campaign trigger within 7 days
        const recent = await prisma.messageLog.findFirst({
          where: {
            autoCampaignId: flow.id,
            customerId: customer.id,
            createdAt: { gte: new Date(now.getTime() - 7 * 24 * 3600 * 1000) },
          },
        });
        if (recent) continue;

        try {
          await deductCreditsAtomic(
            flow.merchantId,
            flow.channel,
            1,
            `AUTO_${flow.trigger}`
          );
        } catch (err) {
          if (err instanceof InsufficientCreditsError) break;
          throw err;
        }

        const log = await prisma.messageLog.create({
          data: {
            merchantId: flow.merchantId,
            customerId: customer.id,
            autoCampaignId: flow.id,
            channel: flow.channel,
            status: "QUEUED",
          },
        });

        const customerPortalBase =
          process.env.NEXT_PUBLIC_CUSTOMER_APP_URL?.replace(/\/$/, "") ||
          "http://localhost:3001";
        const rewardLink = flow.merchant.slug
          ? `${customerPortalBase}/c/${flow.merchant.slug}`
          : customerPortalBase;
        const tplVars = {
          customerName: customer.name,
          storeName: flow.merchant.name,
          pointsBalance: customer.pointsBalance,
          cashbackBalance: customer.cashbackBalance,
          visitCount: customer.visitCount,
          totalSpent: customer.totalSpent,
          lifecycleStage: customer.lifecycleStage,
          lastVisitAt: customer.lastVisitAt,
          referralCode: customer.referralCode,
          rewardLink,
          currency: flow.merchant.currency,
        };
        const body = renderCampaignTemplate(flow.templateBody, tplVars);
        const headerText = flow.headerText
          ? renderCampaignTemplate(flow.headerText, tplVars)
          : null;
        const footerText = flow.footerText
          ? renderCampaignTemplate(flow.footerText, tplVars)
          : null;

        const isWhatsapp =
          flow.channel === "WHATSAPP_MARKETING" ||
          flow.channel === "WHATSAPP_UTILITY";
        const sendRes = await dispatchMessageThroughProvider({
          channel: flow.channel,
          toPhone: customer.phone,
          toEmail: customer.email,
          subject: headerText || `${flow.merchant.name} — Thinking of you`,
          body,
          headerText,
          footerText,
          metaTemplateName: flow.metaTemplateName,
          mediaUrl: flow.mediaUrl,
          buttons: Array.isArray(flow.buttons)
            ? (flow.buttons as CampaignButtonInput[])
            : [],
          useTemplate: isWhatsapp,
          customerName: customer.name,
          storeName: flow.merchant.name,
        });

        if (sendRes.success) {
          await prisma.messageLog.update({
            where: { id: log.id },
            data: {
              status: "SENT",
              providerMsgId: sendRes.providerMsgId,
              sentAt: new Date(),
            },
          });
          if (isWhatsapp) {
            await recordWhatsappChatMessage({
              merchantId: flow.merchantId,
              customerId: customer.id,
              body,
              headerText,
              footerText,
              mediaUrl: flow.mediaUrl,
              buttons: Array.isArray(flow.buttons)
                ? (flow.buttons as CampaignButtonInput[])
                : [],
              providerMsgId: sendRes.providerMsgId,
            });
          }
        } else {
          await prisma.messageLog.update({
            where: { id: log.id },
            data: { status: "FAILED", errorMessage: sendRes.errorMessage },
          });
          await refundCreditsAtomic(flow.merchantId, flow.channel, 1, "REFUND");
        }
      }
    }
  },
  { connection }
);

// BE-11: Smart Insights scanner worker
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
    const body = [
      `${data.merchantName} Daily Summary`,
      `Yesterday's Sales: ${data.currency} ${data.yesterday.sales}`,
      `Orders: ${data.yesterday.orders}`,
      `Customers: ${data.yesterday.customers}`,
      `Rewards Redeemed: ${data.yesterday.rewardsRedeemed}`,
      `30-day Mobile Capture Rate: ${data.capturePercent30d}%`,
    ].join("\n");

    const res = await dispatchMessageThroughProvider({
      channel: "EMAIL",
      toEmail: data.recipientEmail,
      subject,
      body,
    });
    if (!res.success) {
      throw new Error(res.errorMessage || "Failed to send summary email");
    }
  },
  { connection }
);

for (const w of [campaignWorker, lifecycleWorker, insightsWorker, emailReportWorker]) {
  w.on("failed", (job, err) => {
    console.error(`[worker:${w.name}] job ${job?.id} failed:`, err.message);
  });
}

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
    console.error("[worker:insights] repeat schedule error:", err.message);
  });

void lifecycleQueue
  .add(
    "daily-lifecycle-cron",
    {},
    {
      repeat: { every: 24 * 60 * 60 * 1000 },
      jobId: "daily-lifecycle-cron",
    }
  )
  .catch((err: Error) => {
    console.error("[worker:lifecycle] repeat schedule error:", err.message);
  });

console.log(
  "[worker] BullMQ worker started for queues:",
  Object.values(QUEUES).join(", ")
);
