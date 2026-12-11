import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpsertLoyaltyProgramSchema } from "@business-expand/shared";
import { signAuthToken } from "../lib/auth.js";

const mockPrisma = vi.hoisted(() => ({
  merchant: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  customer: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    create: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  order: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  loyaltyProgram: {
    findFirst: vi.fn(),
  },
  loyaltyTransaction: {
    create: vi.fn(),
  },
  feedback: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  referral: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  membershipPlan: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  customerMembership: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  messageLog: {
    findFirst: vi.fn(),
  },
  autoCampaign: {
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(),
}));

mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
  if (typeof arg === "function") {
    return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
  }
  if (Array.isArray(arg)) {
    return Promise.all(arg);
  }
  return arg;
});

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

describe("Sprint 5 Feedback, Referrals, Membership & POS Webhooks (BE-18 to BE-21)", () => {
  const authToken = signAuthToken({
    userId: "user_1",
    merchantId: "merch_1",
    email: "owner@cafe.in",
  });
  const authHeaders = { authorization: `Bearer ${authToken}` };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces JWT auth on protected Sprint 5 endpoints", async () => {
    const app = await buildApp({ logger: false });
    const protectedEndpoints = [
      ["GET", "/api/v1/feedback"],
      ["PATCH", "/api/v1/feedback/fb_1/resolve"],
      ["GET", "/api/v1/referrals"],
      ["PUT", "/api/v1/referrals"],
      ["GET", "/api/v1/membership/plans"],
      ["POST", "/api/v1/membership/plans"],
      ["PUT", "/api/v1/membership/plans"],
      ["POST", "/api/v1/membership/enroll"],
    ] as const;

    for (const [method, url] of protectedEndpoints) {
      const res = await app.inject({ method, url });
      expect(res.statusCode, `${method} ${url} should require auth`).toBe(401);
    }
    await app.close();
  });

  it("BE-18: routes >=4 star feedback to Google Review and <=3 star to internal alerts", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: "merch_1",
      name: "Brew & Bean",
      googleReviewUrl: "https://g.page/r/brew-bean/review",
    });
    mockPrisma.feedback.create
      .mockResolvedValueOnce({ id: "fb_pos", rating: 5, routedTo: "GOOGLE_REVIEW" })
      .mockResolvedValueOnce({ id: "fb_neg", rating: 2, routedTo: "INTERNAL" });

    const positiveRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/brew-bean/feedback",
      payload: { rating: 5, comment: "Amazing coffee!" },
    });
    expect(positiveRes.statusCode).toBe(201);
    expect(positiveRes.json()).toMatchObject({
      feedback: { routedTo: "GOOGLE_REVIEW" },
      googleReviewUrl: "https://g.page/r/brew-bean/review",
    });

    const negativeRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/brew-bean/feedback",
      payload: { rating: 2, comment: "Cold latte" },
    });
    expect(negativeRes.statusCode).toBe(201);
    expect(negativeRes.json()).toMatchObject({
      feedback: { routedTo: "INTERNAL" },
      googleReviewUrl: null,
    });

    // Merchant list + resolve
    mockPrisma.feedback.findMany.mockResolvedValue([
      {
        id: "fb_pos",
        merchantId: "merch_1",
        customerId: null,
        customer: null,
        rating: 5,
        comment: "Amazing coffee!",
        routedTo: "GOOGLE_REVIEW",
        isResolved: true,
        createdAt: new Date(),
      },
      {
        id: "fb_neg",
        merchantId: "merch_1",
        customerId: null,
        customer: null,
        rating: 2,
        comment: "Cold latte",
        routedTo: "INTERNAL",
        isResolved: false,
        createdAt: new Date(),
      },
    ]);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/feedback",
      headers: authHeaders,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().stats).toEqual({
      totalFeedbacks: 2,
      averageRating: 3.5,
      negativePercent: 50,
      unresolvedCount: 1,
    });

    mockPrisma.feedback.findFirst.mockResolvedValue({
      id: "fb_neg",
      merchantId: "merch_1",
    });
    mockPrisma.feedback.update.mockResolvedValue({
      id: "fb_neg",
      merchantId: "merch_1",
      customerId: null,
      customer: null,
      rating: 2,
      comment: "Cold latte",
      routedTo: "INTERNAL",
      isResolved: true,
      createdAt: new Date(),
    });

    const resolveRes = await app.inject({
      method: "PATCH",
      url: "/api/v1/feedback/fb_neg/resolve",
      headers: authHeaders,
      payload: { isResolved: true },
    });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.json().feedback.isResolved).toBe(true);

    // Direct reply to feedback alert without phone saves resolution note & resolves
    mockPrisma.feedback.findFirst.mockResolvedValue({
      id: "fb_neg",
      merchantId: "merch_1",
      customerId: null,
      customer: null,
      merchant: { name: "Brew & Bean" },
    });
    mockPrisma.feedback.update.mockResolvedValue({
      id: "fb_neg",
      merchantId: "merch_1",
      customerId: null,
      customer: null,
      rating: 2,
      comment: "Cold latte",
      routedTo: "INTERNAL",
      isResolved: true,
      resolutionNote: "Sorry! Complimentary coffee on next visit.",
      repliedAt: new Date(),
      createdAt: new Date(),
    });
    const replyRes = await app.inject({
      method: "POST",
      url: "/api/v1/feedback/fb_neg/reply",
      headers: authHeaders,
      payload: {
        message: "Sorry! Complimentary coffee on next visit.",
        markResolved: true,
      },
    });
    expect(replyRes.statusCode).toBe(200);
    expect(replyRes.json().feedback.resolutionNote).toBe(
      "Sorry! Complimentary coffee on next visit."
    );
    expect(replyRes.json().whatsappSent).toBe(false);

    // Cashback percentage cannot exceed 100%
    const badCashback = UpsertLoyaltyProgramSchema.safeParse({
      type: "CASHBACK",
      cashbackMode: "BASIC",
      isActive: true,
      rulesConfig: { percent: 105 },
      rewardsCatalog: [],
    });
    expect(badCashback.success).toBe(false);
    const validCashback = UpsertLoyaltyProgramSchema.safeParse({
      type: "CASHBACK",
      cashbackMode: "BASIC",
      isActive: true,
      rulesConfig: { percent: 100 },
      rewardsCatalog: [],
    });
    expect(validCashback.success).toBe(true);

    await app.close();
  });

  it("BE-19: configures referral rules and awards dual-sided points on claim", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.merchant.update.mockResolvedValue({ id: "merch_1" });
    const putRes = await app.inject({
      method: "PUT",
      url: "/api/v1/referrals",
      headers: authHeaders,
      payload: {
        isActive: true,
        referrerPoints: 200,
        refereePoints: 100,
        minOrderAmount: 250,
      },
    });
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().rules.referrerPoints).toBe(200);

    // Public referral claim
    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: "merch_1",
      slug: "brew-bean",
      referralConfig: {
        isActive: true,
        referrerPoints: 200,
        refereePoints: 100,
      },
    });
    mockPrisma.customer.findFirst.mockResolvedValue({
      id: "cust_ref_1",
      name: "Priya",
      phone: "+919876543210",
      referralCode: "PRIY8841",
    });
    mockPrisma.customer.findUnique.mockResolvedValue(null);
    mockPrisma.customer.create.mockResolvedValue({
      id: "cust_new_2",
      name: "Karan",
      phone: "+919988776655",
      pointsBalance: 100,
    });
    mockPrisma.customer.update.mockResolvedValue({ id: "cust_ref_1" });
    mockPrisma.loyaltyTransaction.create.mockResolvedValue({ id: "ltx_1" });
    mockPrisma.referral.create.mockResolvedValue({ id: "ref_1" });

    const claimRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/brew-bean/refer/claim",
      payload: {
        referralCode: "PRIY8841",
        refereePhone: "9988776655",
        refereeName: "Karan",
      },
    });
    expect(claimRes.statusCode).toBe(201);
    expect(claimRes.json()).toMatchObject({
      referrerPointsAwarded: 200,
      refereePointsAwarded: 100,
    });
    expect(mockPrisma.loyaltyTransaction.create).toHaveBeenCalledTimes(2);

    await app.close();
  });

  it("BE-20: creates VIP membership plans and enrolls subscribers", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.membershipPlan.create.mockResolvedValue({
      id: "plan_1",
      merchantId: "merch_1",
      name: "Gold Brew Pass",
      price: 999,
      durationDays: 90,
      perksSummary: "15% off every bill",
      isActive: true,
      createdAt: new Date(),
    });

    const createPlanRes = await app.inject({
      method: "POST",
      url: "/api/v1/membership/plans",
      headers: authHeaders,
      payload: {
        name: "Gold Brew Pass",
        price: 999,
        durationDays: 90,
        perksSummary: "15% off every bill",
      },
    });
    expect(createPlanRes.statusCode).toBe(201);
    expect(createPlanRes.json().plan.name).toBe("Gold Brew Pass");

    mockPrisma.membershipPlan.findFirst.mockResolvedValue({
      id: "plan_1",
      merchantId: "merch_1",
      name: "Gold Brew Pass",
      price: 999,
      durationDays: 90,
    });
    mockPrisma.customer.upsert.mockResolvedValue({
      id: "cust_1",
      name: "Priya",
      phone: "+919876543210",
    });
    mockPrisma.customerMembership.create.mockResolvedValue({
      id: "sub_1",
      planId: "plan_1",
      customerId: "cust_1",
      startsAt: new Date(),
      expiresAt: new Date(Date.now() + 90 * 86400000),
      status: "ACTIVE",
    });

    const enrollRes = await app.inject({
      method: "POST",
      url: "/api/v1/membership/enroll",
      headers: authHeaders,
      payload: {
        planId: "plan_1",
        phone: "9876543210",
        customerName: "Priya",
      },
    });
    expect(enrollRes.statusCode).toBe(201);
    expect(enrollRes.json().subscription).toMatchObject({
      planName: "Gold Brew Pass",
      status: "ACTIVE",
    });

    await app.close();
  });

  it("BE-21: authenticates POS webhook via x-pos-api-key and ingests order", async () => {
    const app = await buildApp({ logger: false });

    const missingKeyRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/pos",
      payload: { phone: "9876543210", amount: 500 },
    });
    expect(missingKeyRes.statusCode).toBe(401);

    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: "merch_1",
      name: "Brew & Bean",
    });
    mockPrisma.order.findUnique.mockResolvedValue(null);
    mockPrisma.customer.findUnique.mockResolvedValue(null);
    mockPrisma.customer.create.mockResolvedValue({
      id: "cust_pos_1",
      merchantId: "merch_1",
      phone: "+919876543210",
      name: "POS Guest",
      visitCount: 1,
      totalSpent: 750,
    });
    mockPrisma.order.create.mockResolvedValue({
      id: "ord_pos_1",
      merchantId: "merch_1",
      customerId: "cust_pos_1",
      externalPosId: "POS-991",
      amount: 750,
      source: "POS_WEBHOOK",
      orderedAt: new Date(),
    });
    mockPrisma.loyaltyProgram.findFirst.mockResolvedValue(null);
    mockPrisma.customer.findUniqueOrThrow.mockResolvedValue({
      id: "cust_pos_1",
      phone: "+919876543210",
      name: "POS Guest",
      orders: [],
      loyaltyTransactions: [],
    });
    mockPrisma.messageLog.findFirst.mockResolvedValue(null);
    mockPrisma.autoCampaign.findUnique.mockResolvedValue(null);

    const okRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/pos",
      headers: { "x-pos-api-key": "eb_pos_live_key_123" },
      payload: {
        externalPosId: "POS-991",
        phone: "9876543210",
        customerName: "POS Guest",
        amount: 750,
      },
    });
    expect(okRes.statusCode).toBe(201);
    expect(okRes.json()).toMatchObject({
      merchantId: "merch_1",
      idempotentDuplicate: false,
      order: { externalPosId: "POS-991", source: "POS_WEBHOOK" },
    });

    await app.close();
  });
});
