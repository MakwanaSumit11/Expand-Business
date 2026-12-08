import { calculateLoyaltyEarn, type LoyaltyProgram } from "@business-expand/db";
import { describe, expect, it, vi } from "vitest";
import { signAuthToken } from "../lib/auth.js";

const mockPrisma = vi.hoisted(() => ({
  merchant: {
    findUnique: vi.fn(),
  },
  customer: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  loyaltyProgram: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  loyaltyTransaction: {
    create: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
  },
  qrCode: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}));

mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
  if (typeof arg === "function") {
    return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
  }
  return arg;
});

vi.mock("@business-expand/db", async () => {
  const actual = await vi.importActual<typeof import("@business-expand/db")>("@business-expand/db");
  return {
    ...actual,
    prisma: mockPrisma,
  };
});

import { buildApp } from "../server.js";

describe("Sprint 2 Loyalty Engine & Routes", () => {
  const authToken = signAuthToken({
    userId: "user_1",
    merchantId: "merch_1",
    email: "owner@cafe.in",
  });
  const authHeaders = { authorization: `Bearer ${authToken}` };

  it("BE-06: calculates points & cashback for CASHBACK (BASIC & LIFETIME_SPENT), AMOUNT_SPENT, VISIT_MADE", () => {
    const baseProgram = {
      id: "lp1",
      merchantId: "m1",
      isActive: true,
      rewardsCatalog: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const basicCashback: LoyaltyProgram = {
      ...baseProgram,
      type: "CASHBACK",
      cashbackMode: "BASIC",
      rulesConfig: { percent: 10 },
    };
    expect(calculateLoyaltyEarn(basicCashback, 500, 0)).toMatchObject({
      txType: "CASHBACK_CREDIT",
      cashbackDelta: 50,
      pointsDelta: 0,
    });

    const tieredCashback: LoyaltyProgram = {
      ...baseProgram,
      type: "CASHBACK",
      cashbackMode: "LIFETIME_SPENT",
      rulesConfig: {
        percent: 5,
        tiers: [
          { minLifetimeSpent: 0, percent: 5 },
          { minLifetimeSpent: 5000, percent: 15 },
        ],
      },
    };
    expect(calculateLoyaltyEarn(tieredCashback, 1000, 4500)).toMatchObject({
      cashbackDelta: 150,
    });

    const amountSpent: LoyaltyProgram = {
      ...baseProgram,
      type: "AMOUNT_SPENT",
      cashbackMode: null,
      rulesConfig: { spendUnit: 100, pointsPerUnit: 10 },
    };
    expect(calculateLoyaltyEarn(amountSpent, 450, 0)).toMatchObject({
      txType: "EARN",
      pointsDelta: 40,
    });

    const visitMade: LoyaltyProgram = {
      ...baseProgram,
      type: "VISIT_MADE",
      cashbackMode: null,
      rulesConfig: { pointsPerVisit: 25 },
    };
    expect(calculateLoyaltyEarn(visitMade, 200, 0)).toMatchObject({
      txType: "EARN",
      pointsDelta: 25,
    });
  });

  it("BE-05: POST /api/v1/loyalty configures an AMOUNT_SPENT program", async () => {
    const app = await buildApp({ logger: false });
    mockPrisma.loyaltyProgram.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.loyaltyProgram.findFirst.mockResolvedValueOnce(null);
    mockPrisma.loyaltyProgram.create.mockResolvedValueOnce({
      id: "lp_1",
      merchantId: "merch_1",
      type: "AMOUNT_SPENT",
      cashbackMode: null,
      isActive: true,
      rulesConfig: { spendUnit: 100, pointsPerUnit: 10 },
      rewardsCatalog: [],
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/loyalty",
      headers: authHeaders,
      payload: {
        type: "AMOUNT_SPENT",
        isActive: true,
        rulesConfig: { spendUnit: 100, pointsPerUnit: 10 },
        rewardsCatalog: [],
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().program.type).toBe("AMOUNT_SPENT");
    await app.close();
  });

  it("BE-06: POST /api/v1/loyalty/redeem writes immutable LoyaltyTransaction", async () => {
    const app = await buildApp({ logger: false });
    mockPrisma.customer.findFirst.mockResolvedValueOnce({
      id: "cust_1",
      merchantId: "merch_1",
      pointsBalance: 200,
      cashbackBalance: 0,
    });
    mockPrisma.customer.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.loyaltyTransaction.create.mockResolvedValueOnce({
      id: "ltx_1",
      txType: "REDEEM",
      pointsDelta: -100,
      cashbackDelta: 0,
      revenueImpact: 450,
    });
    mockPrisma.customer.findUniqueOrThrow.mockResolvedValueOnce({
      id: "cust_1",
      pointsBalance: 100,
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/loyalty/redeem",
      headers: authHeaders,
      payload: {
        customerId: "cust_1",
        pointsToRedeem: 100,
        orderAmount: 450,
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().transaction.txType).toBe("REDEEM");
    expect(res.json().customer.pointsBalance).toBe(100);
    await app.close();
  });

  it("BE-07: GET /q/:shortCode increments scanCount and redirects to web-customer", async () => {
    const app = await buildApp({ logger: false });
    mockPrisma.qrCode.findUnique.mockResolvedValueOnce({
      id: "qr_1",
      merchantId: "merch_1",
      purpose: "LOYALTY_CHECKIN",
      shortCode: "abc12345",
      merchant: { slug: "cafe-mitra" },
    });
    mockPrisma.qrCode.update.mockResolvedValueOnce({});

    const res = await app.inject({ method: "GET", url: "/q/abc12345" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain("/cafe-mitra?qr=abc12345");
    await app.close();
  });

  it("BE-08: POST /api/v1/public/:storeSlug/checkin and GET /wallet work unauthenticated", async () => {
    const app = await buildApp({ logger: false });
    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: "merch_1",
      name: "Cafe Mitra",
      slug: "cafe-mitra",
      logoUrl: null,
      bannerUrl: null,
      primaryColor: "#0D9488",
      currency: "INR",
      googleReviewUrl: null,
      loyaltyPrograms: [],
    });
    mockPrisma.customer.findUnique.mockResolvedValueOnce(null);
    mockPrisma.customer.upsert.mockResolvedValueOnce({
      id: "cust_1",
      phone: "+919876543210",
      name: "Asha",
      pointsBalance: 0,
      cashbackBalance: 0,
    });

    const checkinRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/cafe-mitra/checkin",
      payload: { phone: "9876543210", name: "Asha" },
    });
    expect(checkinRes.statusCode).toBe(201);
    expect(checkinRes.json().created).toBe(true);

    mockPrisma.customer.findUnique.mockResolvedValueOnce({
      id: "cust_1",
      phone: "+919876543210",
      pointsBalance: 50,
      loyaltyTransactions: [],
    });

    const walletRes = await app.inject({
      method: "GET",
      url: "/api/v1/public/cafe-mitra/wallet?phone=9876543210",
    });
    expect(walletRes.statusCode).toBe(200);
    expect(walletRes.json().customer.pointsBalance).toBe(50);

    // Frontend-compatible cashbackAmount redemption
    mockPrisma.customer.findUnique.mockResolvedValueOnce({
      id: "cust_1",
      merchantId: "merch_1",
      phone: "+919876543210",
      pointsBalance: 50,
      cashbackBalance: 100,
    });
    mockPrisma.customer.findFirst.mockResolvedValueOnce({
      id: "cust_1",
      merchantId: "merch_1",
      pointsBalance: 50,
      cashbackBalance: 100,
    });
    mockPrisma.customer.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.loyaltyTransaction.create.mockResolvedValueOnce({
      id: "ltx_cb_1",
      txType: "CASHBACK_REDEEM",
      pointsDelta: 0,
      cashbackDelta: -40,
      revenueImpact: 0,
    });
    mockPrisma.customer.findUniqueOrThrow.mockResolvedValueOnce({
      id: "cust_1",
      phone: "+919876543210",
      pointsBalance: 50,
      cashbackBalance: 60,
    });
    mockPrisma.loyaltyTransaction.findMany.mockResolvedValueOnce([
      {
        id: "ltx_cb_1",
        txType: "CASHBACK_REDEEM",
        pointsDelta: 0,
        cashbackDelta: -40,
        revenueImpact: 0,
      },
    ]);

    const redeemRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/cafe-mitra/redeem",
      payload: { phone: "9876543210", cashbackAmount: 40 },
    });
    expect(redeemRes.statusCode).toBe(200);
    expect(redeemRes.json().customer.cashbackBalance).toBe(60);
    expect(redeemRes.json().merchant.slug).toBe("cafe-mitra");
    expect(redeemRes.json().transactions).toHaveLength(1);
    await app.close();
  });

  it("BE-05/FE-05: accepts frontend CASHBACK LIFETIME_SPENT payload with minLifetimeSpend", async () => {
    const app = await buildApp({ logger: false });
    mockPrisma.loyaltyProgram.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.loyaltyProgram.findFirst.mockResolvedValueOnce(null);
    mockPrisma.loyaltyProgram.create.mockResolvedValueOnce({
      id: "lp_2",
      merchantId: "merch_1",
      type: "CASHBACK",
      cashbackMode: "LIFETIME_SPENT",
      isActive: true,
      rulesConfig: {
        tiers: [{ minLifetimeSpend: 5000, percent: 12 }],
      },
      rewardsCatalog: [],
    });

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/loyalty",
      headers: authHeaders,
      payload: {
        type: "CASHBACK",
        cashbackMode: "LIFETIME_SPENT",
        isActive: true,
        rulesConfig: {
          percent: 10,
          tiers: [
            { minLifetimeSpend: 0, percent: 5 },
            { minLifetimeSpend: 5000, percent: 12 },
          ],
          spendUnit: 100,
          pointsPerUnit: 10,
          pointsPerVisit: 25,
        },
        rewardsCatalog: [],
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().program.cashbackMode).toBe("LIFETIME_SPENT");
    await app.close();
  });
});
