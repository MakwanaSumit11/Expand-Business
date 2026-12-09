import { Prisma, prisma } from "@business-expand/db";
import type {
  CampaignSegmentFilterInput,
  CreditChannelDto,
} from "@business-expand/shared";

/**
 * Builds a Prisma CustomerWhereInput from segment filters and optional channel constraints.
 */
export function buildAudienceWhere(
  merchantId: string,
  filter: CampaignSegmentFilterInput,
  channel?: CreditChannelDto
): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = { merchantId };

  if (filter.lifecycleStages?.length) {
    where.lifecycleStage = { in: filter.lifecycleStages };
  }
  if (filter.tags?.length) {
    where.tags = { hasSome: filter.tags };
  }
  if (filter.minVisits !== undefined) {
    where.visitCount = { gte: filter.minVisits };
  }
  if (filter.minTotalSpent !== undefined) {
    where.totalSpent = { gte: filter.minTotalSpent };
  }

  if (channel === "EMAIL") {
    where.email = { not: null };
  } else if (filter.hasValidPhone !== false && channel !== undefined) {
    where.isPhoneValid = true;
  } else if (filter.hasValidPhone) {
    where.isPhoneValid = true;
  }

  return where;
}

export function renderMessageTemplate(
  templateBody: string,
  vars: {
    customerName?: string | null;
    storeName?: string | null;
    pointsBalance?: number;
  }
): string {
  return templateBody
    .replace(/\{\{\s*name\s*\}\}/gi, vars.customerName?.trim() || "there")
    .replace(/\{\{\s*store\s*\}\}/gi, vars.storeName?.trim() || "our store")
    .replace(/\{\{\s*points\s*\}\}/gi, String(vars.pointsBalance ?? 0));
}

/**
 * Attributes a completed order to the most recent campaign or auto-campaign
 * message sent to the customer within the past 7 days (BE-15).
 */
export async function attributeOrderToRecentCampaign(
  merchantId: string,
  customerId: string,
  orderId: string,
  amount: number,
  orderedAt = new Date()
): Promise<{ attributedCampaignId: string | null }> {
  const sevenDaysAgo = new Date(orderedAt);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const recentLog = await prisma.messageLog.findFirst({
    where: {
      merchantId,
      customerId,
      status: { in: ["QUEUED", "SENT", "DELIVERED", "READ"] },
      createdAt: { gte: sevenDaysAgo },
      OR: [{ campaignId: { not: null } }, { autoCampaignId: { not: null } }],
    },
    orderBy: { createdAt: "desc" },
  });

  if (!recentLog) {
    return { attributedCampaignId: null };
  }

  if (recentLog.campaignId) {
    await prisma.$transaction([
      prisma.order.update({
        where: { id: orderId },
        data: { attributedCampaignId: recentLog.campaignId },
      }),
      prisma.campaign.update({
        where: { id: recentLog.campaignId },
        data: {
          visitedCount: { increment: 1 },
          approxRevenueGain: { increment: amount },
        },
      }),
    ]);
    return { attributedCampaignId: recentLog.campaignId };
  }

  if (recentLog.autoCampaignId) {
    await prisma.autoCampaign.update({
      where: { id: recentLog.autoCampaignId },
      data: {
        visitedCount: { increment: 1 },
        approxRevenueGain: { increment: amount },
      },
    });
  }

  return { attributedCampaignId: null };
}
