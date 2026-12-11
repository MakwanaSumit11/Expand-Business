import { describe, expect, it, vi, beforeEach } from "vitest";
import { signAuthToken } from "../lib/auth.js";

const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  merchant: {
    findUnique: vi.fn(),
  },
  businessHours: {
    findMany: vi.fn(),
  },
  order: {
    findMany: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
  },
  customer: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
  loyaltyProgram: {
    findFirst: vi.fn(),
  },
  loyaltyTransaction: {
    findMany: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
  },
  campaign: {
    findMany: vi.fn(),
  },
  feedback: {
    findMany: vi.fn(),
  },
  autoCampaign: {
    findMany: vi.fn(),
  },
  qrCode: {
    findMany: vi.fn(),
  },
  referral: {
    findMany: vi.fn(),
  },
  smartInsight: {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("@business-expand/db", async () => {
  const actual = await vi.importActual<typeof import("@business-expand/db")>(
    "@business-expand/db"
  );
  return {
    ...actual,
    prisma: mockPrisma,
  };
});

import { buildApp } from "../server.js";
import { resolveBusinessCutoffHour } from "../modules/analytics.js";

describe("Sprint 3 Analytics, Benchmarks & Smart Insights (BE-09 to BE-12)", () => {
  const authToken = signAuthToken({
    userId: "user_1",
    merchantId: "merch_1",
    email: "owner@cafe.in",
  });
  const authHeaders = { authorization: `Bearer ${authToken}` };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("derives late-night cutoff hour from BusinessHours", () => {
    expect(
      resolveBusinessCutoffHour([
        { openTime: "11:00", closeTime: "23:00", isClosed: false },
      ])
    ).toBe(0);
    expect(
      resolveBusinessCutoffHour([
        { openTime: "11:00", closeTime: "02:00", isClosed: false },
      ])
    ).toBe(2);
    expect(
      resolveBusinessCutoffHour([
        { openTime: "18:00", closeTime: "02:30", isClosed: false },
      ])
    ).toBe(3);
  });

  it("enforces JWT authentication on all Sprint 3 endpoints", async () => {
    const app = await buildApp({ logger: false });
    const endpoints = [
      ["GET", "/api/v1/analytics/highlights?day=TODAY"],
      ["GET", "/api/v1/analytics/trends?weeks=12"],
      ["GET", "/api/v1/analytics/benchmarks"],
      ["POST", "/api/v1/analytics/email-report"],
      ["GET", "/api/v1/smart-insights"],
      ["POST", "/api/v1/smart-insights/ins_1/dismiss"],
    ] as const;

    for (const [method, url] of endpoints) {
      const res = await app.inject({ method, url });
      expect(res.statusCode, `${method} ${url} should require auth`).toBe(401);
    }
    await app.close();
  });

  it("BE-09: computes highlights and 12-week trends", async () => {
    const app = await buildApp({ logger: false });
    const now = new Date();

    mockPrisma.businessHours.findMany.mockResolvedValue([
      { openTime: "10:00", closeTime: "22:00", isClosed: false },
    ]);
    mockPrisma.order.findMany.mockResolvedValue([
      { amount: 500, customerId: "cust_1", orderedAt: now },
      { amount: 300, customerId: "cust_2", orderedAt: now },
      { amount: 200, customerId: "cust_1", orderedAt: now },
    ]);
    mockPrisma.loyaltyTransaction.count.mockResolvedValue(2);
    mockPrisma.loyaltyTransaction.findMany.mockResolvedValue([
      { createdAt: now },
    ]);

    const hiRes = await app.inject({
      method: "GET",
      url: "/api/v1/analytics/highlights?day=TODAY",
      headers: authHeaders,
    });
    expect(hiRes.statusCode).toBe(200);
    expect(hiRes.json()).toEqual({
      day: "TODAY",
      sales: 1000,
      orders: 3,
      customers: 2,
      rewardsRedeemed: 2,
      hasBusinessHours: true,
      previous: {
        sales: 1000,
        orders: 3,
        customers: 2,
        rewardsRedeemed: 2,
      },
    });

    const trendRes = await app.inject({
      method: "GET",
      url: "/api/v1/analytics/trends?weeks=12",
      headers: authHeaders,
    });
    expect(trendRes.statusCode).toBe(200);
    const trendJson = trendRes.json();
    expect(trendJson.weeks).toBe(12);
    expect(trendJson.series).toHaveLength(12);
    expect(trendJson.totals).toEqual({
      sales: 1000,
      orders: 3,
      customers: 2,
      rewardsRedeemed: 1,
    });

    await app.close();
  });

  it("BE-10: computes capture rate, visit funnel, AOV, and 6 program summaries", async () => {
    const app = await buildApp({ logger: false });
    const now = new Date();

    mockPrisma.order.count
      .mockResolvedValueOnce(10) // recentOrders30d
      .mockResolvedValueOnce(7); // recentValidOrders30d
    mockPrisma.customer.count
      .mockResolvedValueOnce(7) // validCustomers30d
      .mockResolvedValueOnce(10) // totalCustomers30d
      .mockResolvedValueOnce(20) // totalCustomersCount
      .mockResolvedValueOnce(4); // qrCapturedCustomers
    mockPrisma.customer.findMany.mockResolvedValue([
      { visitCount: 1 },
      { visitCount: 2 },
      { visitCount: 5 },
      { visitCount: 6 },
    ]);
    mockPrisma.order.findMany.mockResolvedValue([
      { amount: 600, orderedAt: now },
      { amount: 400, orderedAt: now },
    ]);
    mockPrisma.loyaltyTransaction.aggregate.mockResolvedValue({
      _count: { id: 3 },
      _sum: { revenueImpact: 1500 },
    });
    mockPrisma.campaign.findMany.mockResolvedValue([
      { sentCount: 50, visitedCount: 8, approxRevenueGain: 4000 },
    ]);
    mockPrisma.feedback.findMany.mockResolvedValue([
      { rating: 5 },
      { rating: 4 },
      { rating: 2 },
    ]);
    mockPrisma.autoCampaign.findMany.mockResolvedValue([
      { isActive: true, visitedCount: 5, approxRevenueGain: 2500 },
      { isActive: false, visitedCount: 0, approxRevenueGain: 0 },
    ]);
    mockPrisma.qrCode.findMany.mockResolvedValue([
      { scanCount: 12 },
      { scanCount: 8 },
    ]);
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { amount: 2200 } });
    mockPrisma.referral.findMany.mockResolvedValue([
      { status: "COMPLETED" },
      { status: "PENDING" },
    ]);

    const res = await app.inject({
      method: "GET",
      url: "/api/v1/analytics/benchmarks",
      headers: authHeaders,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.captureRate30d).toEqual({
      validCapturedCount: 7,
      totalOrdersCount: 10,
      capturePercent: 70,
      industryBenchmarkPercent: 80,
    });
    expect(body.visitFunnel6m.fifthVisitPercent).toBe(50);
    expect(body.aov12m.overallAov).toBe(500);
    expect(body.aov12m.series).toHaveLength(12);
    expect(body.programs.loyalty.redemptions).toBe(3);
    expect(body.programs.feedback).toEqual({
      totalFeedbacks: 3,
      averageRating: 3.7,
      negativePercent: 33,
    });
    expect(body.programs.qrCodes).toEqual({
      activeCount: 2,
      customersCaptured: 4,
      approxRevenue: 2200,
    });

    await app.close();
  });

  it("BE-11: scans and lists smart insights and allows dismissal", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.smartInsight.count.mockResolvedValue(0);
    mockPrisma.customer.count.mockResolvedValue(2);
    mockPrisma.order.count.mockResolvedValue(0);
    mockPrisma.loyaltyProgram.findFirst.mockResolvedValue(null);
    mockPrisma.loyaltyTransaction.count.mockResolvedValue(0);
    mockPrisma.smartInsight.findMany
      .mockResolvedValueOnce([]) // existingActive inside scanner
      .mockResolvedValueOnce([
        {
          id: "ins_1",
          merchantId: "merch_1",
          category: "CAPTURE_RATE",
          severity: "WARNING",
          title: "Capture rate low",
          description: "Place QR standees",
          ctaLabel: "Create Counter QR",
          ctaRoute: "/qr-code",
          isDismissed: false,
          createdAt: new Date(),
        },
      ]);
    mockPrisma.smartInsight.create.mockResolvedValue({ id: "ins_1" });

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/smart-insights",
      headers: authHeaders,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().items).toHaveLength(1);
    expect(mockPrisma.smartInsight.create).toHaveBeenCalled();

    mockPrisma.smartInsight.findFirst.mockResolvedValue({
      id: "ins_1",
      merchantId: "merch_1",
      isDismissed: false,
    });
    mockPrisma.smartInsight.update.mockResolvedValue({
      id: "ins_1",
      isDismissed: true,
    });

    const dismissRes = await app.inject({
      method: "POST",
      url: "/api/v1/smart-insights/ins_1/dismiss",
      headers: authHeaders,
    });
    expect(dismissRes.statusCode).toBe(200);
    expect(dismissRes.json()).toEqual({ id: "ins_1", isDismissed: true });

    await app.close();
  });

  it("BE-12: queues summary email report", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.user.findUnique.mockResolvedValue({ email: "owner@cafe.in" });
    mockPrisma.merchant.findUnique.mockResolvedValue({
      name: "Brew & Bean",
      currency: "INR",
    });
    mockPrisma.businessHours.findMany.mockResolvedValue([]);
    mockPrisma.order.findMany.mockResolvedValue([]);
    mockPrisma.loyaltyTransaction.count.mockResolvedValue(0);
    mockPrisma.order.count.mockResolvedValue(0);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/analytics/email-report",
      headers: authHeaders,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      queued: true,
      recipientEmail: "owner@cafe.in",
    });

    await app.close();
  });
});
