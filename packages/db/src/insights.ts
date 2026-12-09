import { LifecycleStage, Prisma } from "@prisma/client";
import { prisma } from "./index.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface InsightCandidate {
  category: "CAPTURE_RATE" | "RETENTION" | "LOYALTY" | "CAMPAIGN";
  severity: "INFO" | "WARNING" | "OPPORTUNITY";
  title: string;
  description: string;
  ctaLabel: string;
  ctaRoute: string;
}

/**
 * Evaluates merchant customer, order, and loyalty data and generates
 * non-duplicate SmartInsight records for actionable gaps.
 */
export async function scanSmartInsightsForMerchant(
  db: DbClient,
  merchantId: string,
  now = new Date()
) {
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [
    totalCustomers,
    validPhoneCustomers,
    recentOrdersCount,
    recentValidOrdersCount,
    lapsedVipCount,
    atRiskOrLapsedCount,
    activeLoyalty,
    redemptionCount,
    posOrderCount,
    existingActive,
  ] = await Promise.all([
    db.customer.count({ where: { merchantId } }),
    db.customer.count({ where: { merchantId, isPhoneValid: true } }),
    db.order.count({ where: { merchantId, orderedAt: { gte: thirtyDaysAgo } } }),
    db.order.count({
      where: {
        merchantId,
        orderedAt: { gte: thirtyDaysAgo },
        customer: { isPhoneValid: true },
      },
    }),
    db.customer.count({
      where: {
        merchantId,
        lifecycleStage: { in: [LifecycleStage.AT_RISK, LifecycleStage.LAPSED] },
        OR: [{ visitCount: { gte: 2 } }, { totalSpent: { gte: 1000 } }],
      },
    }),
    db.customer.count({
      where: {
        merchantId,
        lifecycleStage: { in: [LifecycleStage.AT_RISK, LifecycleStage.LAPSED] },
      },
    }),
    db.loyaltyProgram.findFirst({ where: { merchantId, isActive: true } }),
    db.loyaltyTransaction.count({
      where: { merchantId, txType: { in: ["REDEEM", "CASHBACK_REDEEM"] } },
    }),
    db.order.count({ where: { merchantId, source: "POS_WEBHOOK" } }),
    db.smartInsight.findMany({
      where: { merchantId, isDismissed: false },
      select: { id: true, category: true, title: true },
    }),
  ]);

  const capturePct =
    recentOrdersCount > 0
      ? Math.round((recentValidOrdersCount / recentOrdersCount) * 100)
      : totalCustomers > 0
        ? Math.round((validPhoneCustomers / totalCustomers) * 100)
        : 0;

  const candidates: InsightCandidate[] = [];

  if (capturePct < 80 || validPhoneCustomers < 5) {
    candidates.push({
      category: "CAPTURE_RATE",
      severity: "WARNING",
      title: `Mobile capture rate is ${capturePct}% — below the 80% industry benchmark`,
      description:
        "Capture phone numbers at billing with counter QR standees or POS sync so customers join your retention and loyalty loops automatically.",
      ctaLabel: "Create Counter QR",
      ctaRoute: "/qr-code",
    });
  }

  if (lapsedVipCount > 0 || atRiskOrLapsedCount > 0) {
    const countLabel = lapsedVipCount > 0 ? lapsedVipCount : atRiskOrLapsedCount;
    const noun = lapsedVipCount > 0 ? "repeat/VIP customers" : "customers";
    candidates.push({
      category: "RETENTION",
      severity: "OPPORTUNITY",
      title: `${countLabel} ${noun} haven't visited in over 30 days`,
      description:
        "Re-engage At-Risk and Lapsed guests with a targeted win-back offer or bonus loyalty points before they churn.",
      ctaLabel: "Launch Win-Back Campaign",
      ctaRoute: "/campaigns",
    });
  }

  if (!activeLoyalty) {
    candidates.push({
      category: "LOYALTY",
      severity: "OPPORTUNITY",
      title: "Activate your Loyalty program to drive repeat visits",
      description:
        "Stores with an active Cashback or Points program convert 1st-time guests into regulars faster.",
      ctaLabel: "Activate Loyalty",
      ctaRoute: "/loyalty",
    });
  } else if (redemptionCount === 0) {
    candidates.push({
      category: "LOYALTY",
      severity: "INFO",
      title: "Add an entry-level reward to spark your first redemption",
      description:
        "Your loyalty program is live, but no rewards have been redeemed yet. Offer an easy 100-150 pt reward to encourage redemption.",
      ctaLabel: "Edit Rewards Catalog",
      ctaRoute: "/loyalty",
    });
  }

  if (posOrderCount === 0) {
    candidates.push({
      category: "CAMPAIGN",
      severity: "INFO",
      title: "Connect your POS webhook for automatic bill & customer capture",
      description:
        "Send completed bills straight from your POS using your store API key to update customer visits and award loyalty points automatically.",
      ctaLabel: "View POS Webhook Key",
      ctaRoute: "/add-customers",
    });
  }

  const existingCategories = new Set(existingActive.map((i) => i.category));
  const created = [];

  for (const item of candidates) {
    if (existingCategories.has(item.category)) continue;
    const row = await db.smartInsight.create({
      data: {
        merchantId,
        category: item.category,
        severity: item.severity,
        title: item.title,
        description: item.description,
        ctaLabel: item.ctaLabel,
        ctaRoute: item.ctaRoute,
      },
    });
    created.push(row);
    existingCategories.add(item.category);
  }

  return created;
}
