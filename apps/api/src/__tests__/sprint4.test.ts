import { beforeEach, describe, expect, it, vi } from "vitest";
import { signAuthToken } from "../lib/auth.js";

const mockPrisma = vi.hoisted(() => ({
  merchant: {
    findUnique: vi.fn(),
  },
  customer: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  creditWallet: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  creditTransaction: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  campaign: {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  autoCampaign: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  messageLog: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  whatsappConversation: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  whatsappMessage: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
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
import { renderMessageTemplate } from "../services/campaign.service.js";

describe("Sprint 4 Credits, Campaigns, Auto Campaigns & WhatsApp Chat (BE-13 to BE-17)", () => {
  const authToken = signAuthToken({
    userId: "user_1",
    merchantId: "merch_1",
    email: "owner@cafe.in",
  });
  const authHeaders = { authorization: `Bearer ${authToken}` };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces JWT authentication on all Sprint 4 merchant routes", async () => {
    const app = await buildApp({ logger: false });
    const protectedEndpoints = [
      ["GET", "/api/v1/credits"],
      ["POST", "/api/v1/credits/refill"],
      ["PUT", "/api/v1/credits/auto-refill"],
      ["GET", "/api/v1/campaigns"],
      ["POST", "/api/v1/campaigns"],
      ["POST", "/api/v1/campaigns/audience-preview"],
      ["GET", "/api/v1/auto-campaigns"],
      ["PUT", "/api/v1/auto-campaigns"],
      ["GET", "/api/v1/whatsapp-chat/conversations"],
      ["GET", "/api/v1/whatsapp-chat/conversations/conv_1/messages"],
      ["POST", "/api/v1/whatsapp-chat/conversations/conv_1/send"],
    ] as const;

    for (const [method, url] of protectedEndpoints) {
      const res = await app.inject({ method, url });
      expect(res.statusCode, `${method} ${url} should require auth`).toBe(401);
    }
    await app.close();
  });

  it("BE-13: lists credits, refills wallet, and updates auto-refill", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_sms",
      channel: "SMS",
      balance: 100,
    });
    mockPrisma.creditWallet.findMany.mockResolvedValue([
      {
        id: "w_sms",
        channel: "SMS",
        balance: 100,
        autoRefillEnabled: false,
        autoRefillMin: 25,
        autoRefillAmount: 500,
        updatedAt: new Date(),
      },
    ]);
    mockPrisma.creditTransaction.findMany.mockResolvedValue([
      {
        id: "ct_1",
        walletId: "w_sms",
        delta: 100,
        reason: "TRIAL_GRANT",
        createdAt: new Date(),
      },
    ]);

    const getRes = await app.inject({
      method: "GET",
      url: "/api/v1/credits",
      headers: authHeaders,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().wallets).toHaveLength(1);
    expect(getRes.json().recentTransactions[0].channel).toBe("SMS");

    mockPrisma.creditWallet.update.mockResolvedValue({
      id: "w_sms",
      channel: "SMS",
      balance: 600,
      autoRefillEnabled: true,
      autoRefillMin: 50,
      autoRefillAmount: 500,
    });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_sms",
      channel: "SMS",
      balance: 600,
    });

    const refillRes = await app.inject({
      method: "POST",
      url: "/api/v1/credits/refill",
      headers: authHeaders,
      payload: { channel: "SMS", amount: 500 },
    });
    expect(refillRes.statusCode).toBe(200);
    expect(refillRes.json().balance).toBe(600);

    const autoRes = await app.inject({
      method: "PUT",
      url: "/api/v1/credits/auto-refill",
      headers: authHeaders,
      payload: {
        channel: "SMS",
        enabled: true,
        minBalance: 50,
        refillAmount: 500,
      },
    });
    expect(autoRes.statusCode).toBe(200);
    expect(autoRes.json().wallet.autoRefillEnabled).toBe(true);

    await app.close();
  });

  it("renders personalized campaign template variables and enforces 402 on low credits", async () => {
    expect(
      renderMessageTemplate("Hi {{name}}, welcome to {{store}} ({{points}} pts)", {
        customerName: "Priya",
        storeName: "Brew & Bean",
        pointsBalance: 240,
      })
    ).toBe("Hi Priya, welcome to Brew & Bean (240 pts)");

    const app = await buildApp({ logger: false });
    mockPrisma.merchant.findUnique.mockResolvedValue({ name: "Brew & Bean" });
    mockPrisma.customer.findMany.mockResolvedValue([
      { id: "c1", name: "A", phone: "+919876543210", email: null, pointsBalance: 0 },
      { id: "c2", name: "B", phone: "+919876543211", email: null, pointsBalance: 0 },
    ]);
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_sms",
      channel: "SMS",
      balance: 1,
      autoRefillEnabled: false,
      autoRefillMin: 25,
      autoRefillAmount: 500,
    });
    mockPrisma.creditWallet.updateMany.mockResolvedValue({ count: 0 });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/campaigns",
      headers: authHeaders,
      payload: {
        name: "Low Credit Test",
        channel: "SMS",
        segmentFilter: {},
        templateBody: "Hello {{name}}",
        sendNow: true,
      },
    });
    expect(res.statusCode).toBe(402);
    expect(res.json().code).toBe("INSUFFICIENT_CREDITS");
    await app.close();
  });

  it("BE-15: previews audience, creates campaign with credit deduction, and refunds on FAILED webhook", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.customer.count.mockResolvedValue(2);
    mockPrisma.customer.findMany.mockResolvedValue([
      {
        id: "cust_1",
        name: "Priya",
        phone: "+919876543210",
        email: "p@example.com",
        lifecycleStage: "ACTIVE",
        pointsBalance: 200,
      },
      {
        id: "cust_2",
        name: "Rohan",
        phone: "+919820112233",
        email: null,
        lifecycleStage: "AT_RISK",
        pointsBalance: 50,
      },
    ]);

    const prevRes = await app.inject({
      method: "POST",
      url: "/api/v1/campaigns/audience-preview",
      headers: authHeaders,
      payload: {
        channel: "WHATSAPP_MARKETING",
        segmentFilter: { lifecycleStages: ["ACTIVE", "AT_RISK"] },
      },
    });
    expect(prevRes.statusCode).toBe(200);
    expect(prevRes.json().eligibleForChannel).toBe(2);

    mockPrisma.merchant.findUnique.mockResolvedValue({ name: "Brew & Bean" });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_wam",
      channel: "WHATSAPP_MARKETING",
      balance: 100,
      autoRefillEnabled: false,
      autoRefillMin: 25,
      autoRefillAmount: 500,
    });
    mockPrisma.creditWallet.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.campaign.create.mockResolvedValue({
      id: "camp_1",
      merchantId: "merch_1",
      name: "Weekend Offer",
      channel: "WHATSAPP_MARKETING",
      status: "SENDING",
      sentCount: 2,
    });
    mockPrisma.messageLog.create.mockResolvedValue({ id: "ml_1" });

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/campaigns",
      headers: authHeaders,
      payload: {
        name: "Weekend Offer",
        channel: "WHATSAPP_MARKETING",
        segmentFilter: { lifecycleStages: ["ACTIVE", "AT_RISK"] },
        templateBody: "Hi {{name}}, enjoy 15% off at {{store}}!",
        sendNow: true,
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().queuedCount).toBe(2);
    expect(createRes.json().remainingBalance).toBe(98);

    // Failed delivery webhook triggers refund
    mockPrisma.messageLog.findFirst.mockResolvedValue({
      id: "ml_1",
      merchantId: "merch_1",
      channel: "WHATSAPP_MARKETING",
      status: "SENT",
      sentAt: new Date(),
    });
    mockPrisma.messageLog.update.mockResolvedValue({
      id: "ml_1",
      status: "FAILED",
    });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({ id: "w_wam" });
    mockPrisma.creditWallet.update.mockResolvedValue({
      id: "w_wam",
      balance: 99,
    });

    const whRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/delivery-status",
      payload: {
        messageLogId: "ml_1",
        status: "FAILED",
        errorMessage: "Undeliverable number",
      },
    });
    expect(whRes.statusCode).toBe(200);
    expect(mockPrisma.creditTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ delta: 1, reason: "REFUND" }),
      })
    );

    await app.close();
  });

  it("BE-16: seeds 5 auto-campaigns and updates trigger configuration", async () => {
    const app = await buildApp({ logger: false });

    mockPrisma.autoCampaign.findFirst.mockResolvedValue({ id: "ac_1" });
    mockPrisma.autoCampaign.findMany.mockResolvedValue([
      { trigger: "ANNIVERSARY", isActive: false },
      { trigger: "BIRTHDAY", isActive: false },
      { trigger: "POST_VISIT", isActive: true },
      { trigger: "WELCOME", isActive: true },
      { trigger: "WIN_BACK", isActive: false },
    ]);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/auto-campaigns",
      headers: authHeaders,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().items).toHaveLength(5);
    expect(listRes.json().activeCount).toBe(2);

    mockPrisma.autoCampaign.update.mockResolvedValue({
      id: "ac_wb",
      trigger: "WIN_BACK",
      isActive: true,
      inactivityDays: 45,
    });

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/v1/auto-campaigns",
      headers: authHeaders,
      payload: {
        trigger: "WIN_BACK",
        channel: "WHATSAPP_MARKETING",
        isActive: true,
        delayHours: 0,
        inactivityDays: 45,
        templateBody: "We miss you {{name}}!",
      },
    });
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().autoCampaign.isActive).toBe(true);

    mockPrisma.autoCampaign.create.mockResolvedValue({
      id: "ac_custom_1",
      trigger: "CUSTOM",
      name: "Weekend VIP Push",
      isActive: true,
    });
    const createCustomRes = await app.inject({
      method: "POST",
      url: "/api/v1/auto-campaigns",
      headers: authHeaders,
      payload: {
        name: "Weekend VIP Push",
        triggerRule: "Inactive for 30 days",
        channel: "WHATSAPP_MARKETING",
        isActive: true,
        delayHours: 0,
        inactivityDays: 30,
        headerText: "VIP Bonus for {{name}}",
        templateBody: "You have {{visits}} visits and {{points}} pts at {{store}}!",
        footerText: "Use code {{referral_code}}",
        buttons: [{ type: "URL", text: "Visit Store", url: "https://multiwebx.com" }],
      },
    });
    expect(createCustomRes.statusCode).toBe(201);
    expect(createCustomRes.json().autoCampaign.trigger).toBe("CUSTOM");

    mockPrisma.autoCampaign.findFirst.mockResolvedValue({
      id: "ac_custom_1",
      trigger: "CUSTOM",
    });
    mockPrisma.autoCampaign.delete.mockResolvedValue({ id: "ac_custom_1" });
    const delRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/auto-campaigns/ac_custom_1",
      headers: authHeaders,
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().deletedId).toBe("ac_custom_1");

    await app.close();
  });

  it("BE-17: handles WhatsApp inbox, send, webhook verification, and inbound Meta webhook", async () => {
    const app = await buildApp({ logger: false });

    // 1. Verify webhook GET handshake
    const verifyRes = await app.inject({
      method: "GET",
      url: "/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=expand_business_verify&hub.challenge=991122",
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body).toBe("991122");

    // 2. Inbound Meta webhook
    mockPrisma.customer.findMany.mockResolvedValue([
      { id: "cust_1", merchantId: "merch_1", phone: "+919876543210" },
    ]);
    mockPrisma.whatsappConversation.upsert.mockResolvedValue({
      id: "conv_1",
      merchantId: "merch_1",
      customerId: "cust_1",
    });
    mockPrisma.whatsappMessage.create.mockResolvedValue({
      id: "wm_1",
      direction: "INBOUND",
      body: "Hi, what are my points?",
    });

    const inboundRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/whatsapp",
      payload: {
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      id: "wamid.123",
                      from: "9876543210",
                      type: "text",
                      text: { body: "Hi, what are my points?" },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    });
    expect(inboundRes.statusCode).toBe(200);
    expect(inboundRes.json().processed).toBe(1);

    // 3. Outbound send deducts 1 credit
    mockPrisma.whatsappConversation.findFirst.mockResolvedValue({
      id: "conv_1",
      merchantId: "merch_1",
      customer: { id: "cust_1", phone: "+919876543210" },
    });
    mockPrisma.creditWallet.findUnique.mockResolvedValue({
      id: "w_wau",
      channel: "WHATSAPP_UTILITY",
      balance: 100,
      autoRefillEnabled: false,
      autoRefillMin: 25,
      autoRefillAmount: 500,
    });
    mockPrisma.creditWallet.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.whatsappMessage.create.mockResolvedValue({
      id: "wm_2",
      conversationId: "conv_1",
      direction: "OUTBOUND",
      body: "You have 420 points!",
      createdAt: new Date(),
    });
    mockPrisma.whatsappConversation.update.mockResolvedValue({ id: "conv_1" });

    const sendRes = await app.inject({
      method: "POST",
      url: "/api/v1/whatsapp-chat/conversations/conv_1/send",
      headers: authHeaders,
      payload: { body: "You have 420 points!", channel: "WHATSAPP_UTILITY" },
    });
    expect(sendRes.statusCode).toBe(201);
    expect(sendRes.json().remainingBalance).toBe(99);

    await app.close();
  });
});
