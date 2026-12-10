import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signAuthToken } from "../lib/auth.js";

const mockPrisma = vi.hoisted(() => ({
  merchant: {
    findUnique: vi.fn(),
  },
  creditWallet: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  creditTransaction: {
    create: vi.fn(),
  },
  creditPaymentOrder: {
    findUnique: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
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
  const actual = await vi.importActual<typeof import("@business-expand/db")>(
    "@business-expand/db"
  );
  return {
    ...actual,
    prisma: mockPrisma,
  };
});

import { buildApp } from "../server.js";

describe("Razorpay Credit Refill Integration", () => {
  const authToken = signAuthToken({
    userId: "user_1",
    merchantId: "merch_1",
    email: "owner@cafe.in",
  });
  const authHeaders = { authorization: `Bearer ${authToken}` };

  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RAZORPAY_KEY_ID = "rzp_test_12345";
    process.env.RAZORPAY_KEY_SECRET = "rzp_secret_67890";
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_abcdef";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it("creates a Razorpay order and persists CreditPaymentOrder", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: "merch_1",
      name: "Cafe Mocha",
    });
    mockPrisma.creditPaymentOrder.create.mockResolvedValue({
      id: "cpo_1",
      merchantId: "merch_1",
      channel: "SMS",
      creditsAmount: 500,
      amountPaise: 12500,
      currency: "INR",
      razorpayOrderId: "order_rzp_123",
      status: "CREATED",
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "order_rzp_123",
        amount: 12500,
        currency: "INR",
        receipt: "cr_merch_1_1",
        status: "created",
      }),
    }) as unknown as typeof fetch;

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/credits/razorpay/order",
      headers: authHeaders,
      payload: { channel: "SMS", amount: 500 },
    });

    expect(res.statusCode).toBe(201);
    const json = res.json();
    expect(json.razorpayOrderId).toBe("order_rzp_123");
    expect(json.keyId).toBe("rzp_test_12345");
    expect(json.amountPaise).toBe(12500);
    expect(json.creditsAmount).toBe(500);

    await app.close();
  });

  it("rejects invalid checkout signatures on verify", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.creditPaymentOrder.findUnique.mockResolvedValue({
      id: "cpo_1",
      merchantId: "merch_1",
      channel: "SMS",
      creditsAmount: 500,
      amountPaise: 12500,
      currency: "INR",
      razorpayOrderId: "order_rzp_123",
      status: "CREATED",
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/credits/razorpay/verify",
      headers: authHeaders,
      payload: {
        razorpayOrderId: "order_rzp_123",
        razorpayPaymentId: "pay_rzp_999",
        razorpaySignature: "invalid_sig",
      },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toContain("Invalid Razorpay payment signature");

    await app.close();
  });

  it("verifies valid checkout signature and credits wallet", async () => {
    const app = await buildApp({ logger: false });

    const orderId = "order_rzp_123";
    const paymentId = "pay_rzp_999";
    const validSig = crypto
      .createHmac("sha256", "rzp_secret_67890")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    mockPrisma.creditPaymentOrder.findUnique.mockResolvedValue({
      id: "cpo_1",
      merchantId: "merch_1",
      channel: "SMS",
      creditsAmount: 500,
      amountPaise: 12500,
      currency: "INR",
      razorpayOrderId: orderId,
      status: "CREATED",
    });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_sms",
      merchantId: "merch_1",
      channel: "SMS",
      balance: 600,
    });
    mockPrisma.creditPaymentOrder.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.creditWallet.update.mockResolvedValue({
      id: "w_sms",
      merchantId: "merch_1",
      channel: "SMS",
      balance: 600,
      autoRefillEnabled: false,
      autoRefillMin: 25,
      autoRefillAmount: 500,
      updatedAt: new Date(),
    });
    mockPrisma.creditTransaction.create.mockResolvedValue({ id: "ct_1" });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/credits/razorpay/verify",
      headers: authHeaders,
      payload: {
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.balance).toBe(600);
    expect(json.alreadyProcessed).toBe(false);
    expect(mockPrisma.creditTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          delta: 500,
          reason: "RAZORPAY_TOPUP",
        }),
      })
    );

    await app.close();
  });

  it("verifies Razorpay webhook signature and fulfills order", async () => {
    const app = await buildApp({ logger: false });

    const webhookPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_wh_1",
            order_id: "order_rzp_wh_1",
          },
        },
      },
    });
    const webhookSig = crypto
      .createHmac("sha256", "whsec_abcdef")
      .update(webhookPayload)
      .digest("hex");

    mockPrisma.creditPaymentOrder.findUnique.mockResolvedValue({
      id: "cpo_2",
      merchantId: "merch_1",
      channel: "EMAIL",
      creditsAmount: 1000,
      amountPaise: 10000,
      currency: "INR",
      razorpayOrderId: "order_rzp_wh_1",
      status: "CREATED",
    });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_email",
      merchantId: "merch_1",
      channel: "EMAIL",
      balance: 100,
    });
    mockPrisma.creditPaymentOrder.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.creditWallet.update.mockResolvedValue({
      id: "w_email",
      merchantId: "merch_1",
      channel: "EMAIL",
      balance: 1100,
    });
    mockPrisma.creditTransaction.create.mockResolvedValue({ id: "ct_2" });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/razorpay",
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": webhookSig,
      },
      payload: webhookPayload,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ received: true });
    expect(mockPrisma.creditWallet.update).toHaveBeenCalled();

    await app.close();
  });
});
