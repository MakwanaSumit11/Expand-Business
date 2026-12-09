import {
  AutoCampaignTrigger,
  deductCreditsAtomic,
  InsufficientCreditsError,
  MessageChannel,
  prisma,
} from "@business-expand/db";
import type { AutoCampaignTriggerDto } from "@business-expand/shared";
import { enqueueCampaignDispatchJob } from "../lib/queues.js";
import { renderMessageTemplate } from "./campaign.service.js";

export const DEFAULT_AUTO_CAMPAIGN_TEMPLATES: Record<
  AutoCampaignTriggerDto,
  {
    channel: MessageChannel;
    delayHours: number;
    inactivityDays: number | null;
    templateBody: string;
  }
> = {
  WELCOME: {
    channel: MessageChannel.WHATSAPP_MARKETING,
    delayHours: 0,
    inactivityDays: null,
    templateBody:
      "Welcome to {{store}}, {{name}}! You've unlocked rewards with your first visit. Show your phone number next time to earn more points!",
  },
  BIRTHDAY: {
    channel: MessageChannel.WHATSAPP_MARKETING,
    delayHours: 0,
    inactivityDays: null,
    templateBody:
      "Happy Birthday {{name}}! Celebrate with us at {{store}} and enjoy a special birthday treat on your next visit.",
  },
  ANNIVERSARY: {
    channel: MessageChannel.WHATSAPP_MARKETING,
    delayHours: 0,
    inactivityDays: null,
    templateBody:
      "Happy Anniversary {{name}}! Make today memorable at {{store}} — your loyalty points ({{points}} pts) are waiting for you.",
  },
  WIN_BACK: {
    channel: MessageChannel.WHATSAPP_MARKETING,
    delayHours: 0,
    inactivityDays: 45,
    templateBody:
      "We miss you at {{store}}, {{name}}! Drop by this week and earn double loyalty points on your order.",
  },
  POST_VISIT: {
    channel: MessageChannel.WHATSAPP_UTILITY,
    delayHours: 2,
    inactivityDays: null,
    templateBody:
      "Thanks for visiting {{store}}, {{name}}! Your current balance is {{points}} pts. We'd love to see you again soon.",
  },
};

const ALL_TRIGGERS: AutoCampaignTrigger[] = [
  AutoCampaignTrigger.WELCOME,
  AutoCampaignTrigger.BIRTHDAY,
  AutoCampaignTrigger.ANNIVERSARY,
  AutoCampaignTrigger.WIN_BACK,
  AutoCampaignTrigger.POST_VISIT,
];

/**
 * Ensures all 5 lifecycle AutoCampaign rows exist for a merchant.
 */
export async function ensureDefaultAutoCampaigns(merchantId: string) {
  for (const trigger of ALL_TRIGGERS) {
    const existing = await prisma.autoCampaign.findUnique({
      where: { merchantId_trigger: { merchantId, trigger } },
    });
    if (!existing) {
      const defaults = DEFAULT_AUTO_CAMPAIGN_TEMPLATES[trigger];
      await prisma.autoCampaign.create({
        data: {
          merchantId,
          trigger,
          channel: defaults.channel,
          isActive: false,
          delayHours: defaults.delayHours,
          inactivityDays: defaults.inactivityDays,
          templateBody: defaults.templateBody,
        },
      });
    }
  }

  return prisma.autoCampaign.findMany({
    where: { merchantId },
    orderBy: { trigger: "asc" },
  });
}

/**
 * Triggers an active event-driven auto-campaign (WELCOME or POST_VISIT).
 * Fails softly if credits are exhausted so checkout/order flow is never blocked.
 */
export async function triggerAutoCampaignEvent(params: {
  merchantId: string;
  customerId: string;
  trigger: "WELCOME" | "POST_VISIT";
}): Promise<{ dispatched: boolean }> {
  const autoCampaign = await prisma.autoCampaign.findUnique({
    where: {
      merchantId_trigger: {
        merchantId: params.merchantId,
        trigger: params.trigger,
      },
    },
  });

  if (!autoCampaign || !autoCampaign.isActive) {
    return { dispatched: false };
  }

  const [customer, merchant] = await Promise.all([
    prisma.customer.findUnique({
      where: { id: params.customerId },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        isPhoneValid: true,
        pointsBalance: true,
      },
    }),
    prisma.merchant.findUnique({
      where: { id: params.merchantId },
      select: { name: true },
    }),
  ]);

  if (!customer) return { dispatched: false };
  if (autoCampaign.channel === "EMAIL" && !customer.email) {
    return { dispatched: false };
  }
  if (autoCampaign.channel !== "EMAIL" && !customer.isPhoneValid) {
    return { dispatched: false };
  }

  try {
    await deductCreditsAtomic(
      params.merchantId,
      autoCampaign.channel,
      1,
      `AUTO_${params.trigger}`,
      prisma
    );
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      return { dispatched: false };
    }
    throw err;
  }

  const renderedBody = renderMessageTemplate(autoCampaign.templateBody, {
    customerName: customer.name,
    storeName: merchant?.name,
    pointsBalance: customer.pointsBalance,
  });

  const log = await prisma.messageLog.create({
    data: {
      merchantId: params.merchantId,
      customerId: customer.id,
      autoCampaignId: autoCampaign.id,
      channel: autoCampaign.channel,
      status: "QUEUED",
    },
  });

  await enqueueCampaignDispatchJob(
    {
      merchantId: params.merchantId,
      autoCampaignId: autoCampaign.id,
      channel: autoCampaign.channel,
      merchantName: merchant?.name ?? "Expand Business Store",
      recipients: [
        {
          messageLogId: log.id,
          customerId: customer.id,
          toPhone: customer.phone,
          toEmail: customer.email,
          body: renderedBody,
        },
      ],
    },
    autoCampaign.delayHours * 3600 * 1000
  );

  return { dispatched: true };
}
