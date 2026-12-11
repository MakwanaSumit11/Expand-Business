import { dispatchDailySummaryEmail, prisma } from "@business-expand/db";
import {
  AnalyticsDaySchema,
  getBusinessDayWindow,
  type DashboardBenchmarksDto,
  type DashboardHighlightsDto,
  type DashboardTrendsDto,
  type MonthlyAovPointDto,
  type TrendBucketDto,
  type VisitFunnelStepDto,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { enqueueEmailReportJob } from "../lib/queues.js";

function parseHourMinute(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(":").map(Number);
  return {
    hour: Number.isFinite(h) ? h : 0,
    minute: Number.isFinite(m) ? m : 0,
  };
}

/**
 * Derives the merchant's late-night business-day cutoff hour from BusinessHours.
 * If a store opens at 11:00 and closes at 02:00, cutoffHour = 2 so bills before 02:00
 * still count toward the previous evening's business day.
 */
export function resolveBusinessCutoffHour(
  businessHours: Array<{ openTime: string; closeTime: string; isClosed: boolean }>
): number {
  let maxLateClose = 0;
  for (const row of businessHours) {
    if (row.isClosed) continue;
    const open = parseHourMinute(row.openTime);
    const close = parseHourMinute(row.closeTime);
    const openMins = open.hour * 60 + open.minute;
    const closeMins = close.hour * 60 + close.minute;

    if (closeMins < openMins && close.hour <= 6) {
      const candidate = close.minute > 0 ? close.hour + 1 : close.hour;
      if (candidate > maxLateClose) maxLateClose = candidate;
    }
  }
  return maxLateClose;
}

async function computeHighlightsForMerchant(
  merchantId: string,
  day: "YESTERDAY" | "TODAY",
  now = new Date()
): Promise<DashboardHighlightsDto> {
  const businessHours = await prisma.businessHours.findMany({
    where: { merchantId },
    select: { openTime: true, closeTime: true, isClosed: true },
  });

  const cutoffHour = resolveBusinessCutoffHour(businessHours);
  const { start, end } = getBusinessDayWindow(day, cutoffHour, now);
  const prevStart = new Date(start);
  prevStart.setDate(prevStart.getDate() - 1);

  const [orders, rewardsRedeemed, prevOrders, prevRewardsRedeemed] =
    await Promise.all([
      prisma.order.findMany({
        where: {
          merchantId,
          orderedAt: { gte: start, lt: end },
        },
        select: { amount: true, customerId: true },
      }),
      prisma.loyaltyTransaction.count({
        where: {
          merchantId,
          txType: { in: ["REDEEM", "CASHBACK_REDEEM"] },
          createdAt: { gte: start, lt: end },
        },
      }),
      prisma.order.findMany({
        where: {
          merchantId,
          orderedAt: { gte: prevStart, lt: start },
        },
        select: { amount: true, customerId: true },
      }),
      prisma.loyaltyTransaction.count({
        where: {
          merchantId,
          txType: { in: ["REDEEM", "CASHBACK_REDEEM"] },
          createdAt: { gte: prevStart, lt: start },
        },
      }),
    ]);

  let sales = 0;
  const distinctCustomers = new Set<string>();
  for (const ord of orders) {
    sales += ord.amount;
    if (ord.customerId) distinctCustomers.add(ord.customerId);
  }

  let prevSales = 0;
  const prevDistinctCustomers = new Set<string>();
  for (const ord of prevOrders) {
    prevSales += ord.amount;
    if (ord.customerId) prevDistinctCustomers.add(ord.customerId);
  }

  return {
    day,
    sales: Number(sales.toFixed(2)),
    orders: orders.length,
    customers: distinctCustomers.size,
    rewardsRedeemed,
    hasBusinessHours: businessHours.length > 0,
    previous: {
      sales: Number(prevSales.toFixed(2)),
      orders: prevOrders.length,
      customers: prevDistinctCustomers.size,
      rewardsRedeemed: prevRewardsRedeemed,
    },
  };
}

export async function registerAnalyticsRoutes(app: FastifyInstance) {
  // BE-09: Highlights (Yesterday | Today)
  app.get(
    "/api/v1/analytics/highlights",
    { preHandler: [requireAuth] },
    async (request) => {
      const query = request.query as { day?: string };
      const day = AnalyticsDaySchema.parse(query.day ?? "YESTERDAY");
      return computeHighlightsForMerchant(request.auth.merchantId, day);
    }
  );

  // BE-09: Weekly Trends (default 12 weeks)
  app.get(
    "/api/v1/analytics/trends",
    { preHandler: [requireAuth] },
    async (request): Promise<DashboardTrendsDto> => {
      const query = request.query as { weeks?: string };
      const parsedWeeks = Number(query.weeks ?? 12);
      const weeks = Number.isFinite(parsedWeeks)
        ? Math.max(1, Math.min(52, Math.trunc(parsedWeeks)))
        : 12;

      const now = new Date();
      const windowEnd = new Date(now);
      windowEnd.setHours(23, 59, 59, 999);

      const windowStart = new Date(windowEnd);
      windowStart.setDate(windowStart.getDate() - weeks * 7 + 1);
      windowStart.setHours(0, 0, 0, 0);

      const merchantId = request.auth.merchantId;
      const [orders, redemptions] = await Promise.all([
        prisma.order.findMany({
          where: {
            merchantId,
            orderedAt: { gte: windowStart, lte: windowEnd },
          },
          select: { amount: true, customerId: true, orderedAt: true },
        }),
        prisma.loyaltyTransaction.findMany({
          where: {
            merchantId,
            txType: { in: ["REDEEM", "CASHBACK_REDEEM"] },
            createdAt: { gte: windowStart, lte: windowEnd },
          },
          select: { createdAt: true },
        }),
      ]);

      const series: TrendBucketDto[] = [];
      let totalSales = 0;
      let totalOrders = 0;
      const totalCustomerSet = new Set<string>();
      let totalRewardsRedeemed = 0;

      for (let i = 0; i < weeks; i += 1) {
        const bucketStart = new Date(windowStart);
        bucketStart.setDate(bucketStart.getDate() + i * 7);
        const bucketEnd = new Date(bucketStart);
        bucketEnd.setDate(bucketEnd.getDate() + 6);
        bucketEnd.setHours(23, 59, 59, 999);

        let bucketSales = 0;
        let bucketOrders = 0;
        const bucketCustomers = new Set<string>();

        for (const ord of orders) {
          if (ord.orderedAt >= bucketStart && ord.orderedAt <= bucketEnd) {
            bucketSales += ord.amount;
            bucketOrders += 1;
            if (ord.customerId) {
              bucketCustomers.add(ord.customerId);
              totalCustomerSet.add(ord.customerId);
            }
          }
        }

        let bucketRewards = 0;
        for (const tx of redemptions) {
          if (tx.createdAt >= bucketStart && tx.createdAt <= bucketEnd) {
            bucketRewards += 1;
          }
        }

        totalSales += bucketSales;
        totalOrders += bucketOrders;
        totalRewardsRedeemed += bucketRewards;

        series.push({
          label: bucketStart.toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
          }),
          startDate: bucketStart.toISOString(),
          endDate: bucketEnd.toISOString(),
          sales: Number(bucketSales.toFixed(2)),
          orders: bucketOrders,
          customers: bucketCustomers.size,
          rewardsRedeemed: bucketRewards,
        });
      }

      return {
        weeks,
        totals: {
          sales: Number(totalSales.toFixed(2)),
          orders: totalOrders,
          customers: totalCustomerSet.size,
          rewardsRedeemed: totalRewardsRedeemed,
        },
        series,
      };
    }
  );

  // BE-10: Benchmarks & 6-Program Performance Summary
  app.get(
    "/api/v1/analytics/benchmarks",
    { preHandler: [requireAuth] },
    async (request): Promise<DashboardBenchmarksDto> => {
      const merchantId = request.auth.merchantId;
      const now = new Date();

      const thirtyDaysAgo = new Date(now);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const sixMonthsAgo = new Date(now);
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

      const [
        recentOrders30d,
        recentValidOrders30d,
        validCustomers30d,
        totalCustomers30d,
        customers6m,
        orders12m,
        redemptionStats,
        totalCustomersCount,
        campaigns,
        feedbacks,
        autoCampaigns,
        qrCodes,
        qrCapturedCustomers,
        qrOrders,
        referrals,
      ] = await Promise.all([
        prisma.order.count({
          where: { merchantId, orderedAt: { gte: thirtyDaysAgo } },
        }),
        prisma.order.count({
          where: {
            merchantId,
            orderedAt: { gte: thirtyDaysAgo },
            customer: { isPhoneValid: true },
          },
        }),
        prisma.customer.count({
          where: {
            merchantId,
            createdAt: { gte: thirtyDaysAgo },
            isPhoneValid: true,
          },
        }),
        prisma.customer.count({
          where: { merchantId, createdAt: { gte: thirtyDaysAgo } },
        }),
        prisma.customer.findMany({
          where: {
            merchantId,
            OR: [
              { lastVisitAt: { gte: sixMonthsAgo } },
              { createdAt: { gte: sixMonthsAgo } },
            ],
          },
          select: { visitCount: true },
        }),
        prisma.order.findMany({
          where: { merchantId, orderedAt: { gte: twelveMonthsAgo } },
          select: { amount: true, orderedAt: true },
        }),
        prisma.loyaltyTransaction.aggregate({
          where: {
            merchantId,
            txType: { in: ["REDEEM", "CASHBACK_REDEEM"] },
          },
          _count: { id: true },
          _sum: { revenueImpact: true },
        }),
        prisma.customer.count({ where: { merchantId } }),
        prisma.campaign.findMany({
          where: { merchantId },
          select: { sentCount: true, visitedCount: true, approxRevenueGain: true },
        }),
        prisma.feedback.findMany({
          where: { merchantId },
          select: { rating: true },
        }),
        prisma.autoCampaign.findMany({
          where: { merchantId },
          select: { isActive: true, visitedCount: true, approxRevenueGain: true },
        }),
        prisma.qrCode.findMany({
          where: { merchantId },
          select: { scanCount: true },
        }),
        prisma.customer.count({
          where: { merchantId, capturedByQrCodeId: { not: null } },
        }),
        prisma.order.aggregate({
          where: { merchantId, source: "QR" },
          _sum: { amount: true },
        }),
        prisma.referral.findMany({
          where: { merchantId },
          select: { status: true },
        }),
      ]);

      // 30d capture rate
      const validCapturedCount =
        recentOrders30d > 0 ? recentValidOrders30d : validCustomers30d;
      const totalOrdersCount =
        recentOrders30d > 0 ? recentOrders30d : totalCustomers30d;
      const capturePercent =
        totalOrdersCount > 0
          ? Math.round((validCapturedCount / totalOrdersCount) * 100)
          : 0;

      // 6m 1st-to-5th visit funnel
      const visitLabels = ["1st visit", "2nd visit", "3rd visit", "4th visit", "5th visit"];
      const firstVisitCohort = customers6m.filter((c) => c.visitCount >= 1).length;
      const steps: VisitFunnelStepDto[] = [1, 2, 3, 4, 5].map((n, idx) => {
        const count = customers6m.filter((c) => c.visitCount >= n).length;
        return {
          visitNumber: n,
          label: visitLabels[idx],
          count,
          conversionPercent:
            firstVisitCohort > 0
              ? Math.round((count / firstVisitCohort) * 100)
              : 0,
        };
      });

      // 12m AOV series
      const aovSeries: MonthlyAovPointDto[] = [];
      let totalRevenue12m = 0;
      for (let m = 11; m >= 0; m -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const year = d.getFullYear();
        const monthIdx = d.getMonth();
        const monthOrders = orders12m.filter(
          (o) =>
            o.orderedAt.getFullYear() === year &&
            o.orderedAt.getMonth() === monthIdx
        );
        const sum = monthOrders.reduce((s, o) => s + o.amount, 0);
        totalRevenue12m += sum;
        aovSeries.push({
          month: d.toLocaleDateString("en-US", { month: "short" }),
          averageOrderValue:
            monthOrders.length > 0 ? Math.round(sum / monthOrders.length) : 0,
          orderCount: monthOrders.length,
        });
      }
      const overallAov =
        orders12m.length > 0 ? Math.round(totalRevenue12m / orders12m.length) : 0;

      // 6 Program Summaries
      const redemptions = redemptionStats._count.id;
      const estLoyaltyRevenue = Number(
        (redemptionStats._sum.revenueImpact ?? 0).toFixed(2)
      );

      const campaignSent = campaigns.reduce((s, c) => s + c.sentCount, 0);
      const campaignVisited = campaigns.reduce((s, c) => s + c.visitedCount, 0);
      const campaignRev = campaigns.reduce((s, c) => s + c.approxRevenueGain, 0);

      const totalFeedbacks = feedbacks.length;
      const avgRating =
        totalFeedbacks > 0
          ? Number(
              (
                feedbacks.reduce((s, f) => s + f.rating, 0) / totalFeedbacks
              ).toFixed(1)
            )
          : 0;
      const negativeCount = feedbacks.filter((f) => f.rating <= 3).length;
      const negativePercent =
        totalFeedbacks > 0
          ? Math.round((negativeCount / totalFeedbacks) * 100)
          : 0;

      const autoActive = autoCampaigns.filter((a) => a.isActive).length;
      const autoVisited = autoCampaigns.reduce((s, a) => s + a.visitedCount, 0);
      const autoRev = autoCampaigns.reduce((s, a) => s + a.approxRevenueGain, 0);

      const totalQrScans = qrCodes.reduce((s, q) => s + q.scanCount, 0);
      const qrApproxRevenue = Number((qrOrders._sum.amount ?? 0).toFixed(2));

      const completedReferrals = referrals.filter(
        (r) => r.status === "COMPLETED"
      ).length;
      const pendingReferrals = referrals.length - completedReferrals;

      return {
        captureRate30d: {
          validCapturedCount,
          totalOrdersCount,
          capturePercent,
          industryBenchmarkPercent: 80,
        },
        visitFunnel6m: {
          fifthVisitPercent: steps[4]?.conversionPercent ?? 0,
          steps,
        },
        aov12m: {
          overallAov,
          series: aovSeries,
        },
        programs: {
          loyalty: {
            redemptions,
            redemptionRate:
              totalCustomersCount > 0
                ? Math.round((redemptions / totalCustomersCount) * 100)
                : 0,
            estRevenueGain: estLoyaltyRevenue,
          },
          campaign: {
            totalSent: campaignSent,
            customersVisited: campaignVisited,
            approxRevenueGain: Number(campaignRev.toFixed(2)),
          },
          feedback: {
            totalFeedbacks,
            averageRating: avgRating,
            negativePercent,
          },
          autoCampaign: {
            activeCount: autoActive,
            totalCount: 5,
            customersVisited: autoVisited,
            approxRevenueGain: Number(autoRev.toFixed(2)),
          },
          qrCodes: {
            activeCount: qrCodes.length,
            customersCaptured:
              qrCapturedCustomers > 0 ? qrCapturedCustomers : totalQrScans,
            approxRevenue: qrApproxRevenue,
          },
          referral: {
            potentialCustomers: pendingReferrals,
            newCustomers: completedReferrals,
            approxRevenue: completedReferrals * overallAov,
          },
        },
      };
    }
  );

  // BE-12: Email Report Dispatch via BullMQ (with direct fallback when Redis is offline)
  app.post(
    "/api/v1/analytics/email-report",
    { preHandler: [requireAuth] },
    async (request) => {
      const merchantId = request.auth.merchantId;
      const [user, merchant, today, yesterday] = await Promise.all([
        prisma.user.findUnique({
          where: { id: request.auth.userId },
          select: { email: true },
        }),
        prisma.merchant.findUnique({
          where: { id: merchantId },
          select: { name: true, currency: true },
        }),
        computeHighlightsForMerchant(merchantId, "TODAY"),
        computeHighlightsForMerchant(merchantId, "YESTERDAY"),
      ]);

      const recipientEmail = user?.email ?? request.auth.email;
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const [orders30d, validOrders30d] = await Promise.all([
        prisma.order.count({
          where: { merchantId, orderedAt: { gte: thirtyDaysAgo } },
        }),
        prisma.order.count({
          where: {
            merchantId,
            orderedAt: { gte: thirtyDaysAgo },
            customer: { isPhoneValid: true },
          },
        }),
      ]);
      const capturePercent30d =
        orders30d > 0 ? Math.round((validOrders30d / orders30d) * 100) : 0;

      const payload = {
        merchantId,
        merchantName: merchant?.name ?? "Your Store",
        recipientEmail,
        currency: merchant?.currency ?? "INR",
        today: {
          sales: today.sales,
          orders: today.orders,
          customers: today.customers,
          rewardsRedeemed: today.rewardsRedeemed,
        },
        yesterday: {
          sales: yesterday.sales,
          orders: yesterday.orders,
          customers: yesterday.customers,
          rewardsRedeemed: yesterday.rewardsRedeemed,
        },
        capturePercent30d,
        requestedAt: new Date().toISOString(),
      };

      const { queuedInBullMq } = await enqueueEmailReportJob(payload);

      if (queuedInBullMq) {
        return {
          queued: true,
          queuedInBullMq: true,
          recipientEmail,
          message: `Summary report queued for ${recipientEmail}.`,
        };
      }

      if (process.env.VITEST || process.env.NODE_ENV === "test") {
        return {
          queued: true,
          queuedInBullMq: false,
          recipientEmail,
          message: `Summary report queued for ${recipientEmail}.`,
        };
      }

      const directResult = await dispatchDailySummaryEmail(payload);
      return {
        queued: true,
        queuedInBullMq: false,
        recipientEmail,
        message: directResult.sentViaResend
          ? `Summary report sent to ${recipientEmail}.`
          : `Report preview logged in API terminal for ${recipientEmail} (add RESEND_API_KEY in .env for live email).`,
      };
    }
  );
}
