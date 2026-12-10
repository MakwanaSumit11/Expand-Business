import {
  ALL_MESSAGE_CHANNELS,
  ensureTrialWallets,
  fulfillCreditPaymentOrder,
  prisma,
  refillCreditsAtomic,
} from "@business-expand/db";
import {
  AutoRefillSettingsSchema,
  calculateCreditPackPaise,
  CreateRazorpayCreditOrderSchema,
  RefillCreditsSchema,
  VerifyRazorpayCreditPaymentSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";
import {
  createRazorpayOrder,
  getRazorpayCredentials,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../services/razorpay.service.js";

export async function registerCreditRoutes(app: FastifyInstance) {
  // BE-13: List all 4 channel credit wallets + recent transactions
  app.get("/api/v1/credits", { preHandler: [requireAuth] }, async (request) => {
    const merchantId = request.auth.merchantId;

    await ensureTrialWallets(prisma, merchantId);

    const wallets = await prisma.creditWallet.findMany({
      where: { merchantId },
    });

    const orderMap = new Map(ALL_MESSAGE_CHANNELS.map((ch, i) => [ch, i]));
    wallets.sort(
      (a, b) => (orderMap.get(a.channel) ?? 99) - (orderMap.get(b.channel) ?? 99)
    );

    const walletIds = wallets.map((w) => w.id);
    const walletChannelById = new Map(wallets.map((w) => [w.id, w.channel]));

    const rawTx = walletIds.length
      ? await prisma.creditTransaction.findMany({
          where: { walletId: { in: walletIds } },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : [];

    return {
      wallets,
      recentTransactions: rawTx.map((tx) => ({
        id: tx.id,
        walletId: tx.walletId,
        channel: walletChannelById.get(tx.walletId) ?? "SMS",
        delta: tx.delta,
        reason: tx.reason,
        createdAt: tx.createdAt,
      })),
    };
  });

  // BE-13: Manual credit refill
  app.post(
    "/api/v1/credits/refill",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = RefillCreditsSchema.parse(request.body);
      const result = await refillCreditsAtomic(
        request.auth.merchantId,
        body.channel,
        body.amount,
        "MANUAL_REFILL",
        prisma
      );

      const wallet = await prisma.creditWallet.findUnique({
        where: { id: result.walletId },
      });

      return {
        wallet,
        balance: result.balance,
      };
    }
  );

  // BE-13: Update auto-refill rules per channel
  app.put(
    "/api/v1/credits/auto-refill",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = AutoRefillSettingsSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      await ensureTrialWallets(prisma, merchantId);

      const wallet = await prisma.creditWallet.update({
        where: {
          merchantId_channel: {
            merchantId,
            channel: body.channel,
          },
        },
        data: {
          autoRefillEnabled: body.enabled,
          autoRefillMin: body.minBalance,
          autoRefillAmount: body.refillAmount,
        },
      });

      return { wallet };
    }
  );

  // Razorpay: Create payment order for credit pack purchase
  app.post(
    "/api/v1/credits/razorpay/order",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = CreateRazorpayCreditOrderSchema.parse(request.body);
      const merchantId = request.auth.merchantId;
      const { keyId } = getRazorpayCredentials();

      const merchant = await prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { id: true, name: true },
      });
      if (!merchant) {
        throw new NotFoundError("Merchant not found");
      }

      const amountPaise = calculateCreditPackPaise(body.channel, body.amount);
      const receipt = `cr_${merchantId.slice(-8)}_${Date.now()}`;

      const rzpOrder = await createRazorpayOrder({
        amountPaise,
        currency: "INR",
        receipt,
        notes: {
          merchantId,
          channel: body.channel,
          creditsAmount: String(body.amount),
        },
      });

      const paymentOrder = await prisma.creditPaymentOrder.create({
        data: {
          merchantId,
          channel: body.channel,
          creditsAmount: body.amount,
          amountPaise: rzpOrder.amount,
          currency: rzpOrder.currency,
          razorpayOrderId: rzpOrder.id,
          status: "CREATED",
        },
      });

      return reply.status(201).send({
        orderId: paymentOrder.id,
        razorpayOrderId: paymentOrder.razorpayOrderId,
        keyId,
        amountPaise: paymentOrder.amountPaise,
        currency: paymentOrder.currency,
        channel: paymentOrder.channel,
        creditsAmount: paymentOrder.creditsAmount,
        merchantName: merchant.name,
        merchantEmail: request.auth.email,
      });
    }
  );

  // Razorpay: Verify checkout signature & credit merchant wallet idempotently
  app.post(
    "/api/v1/credits/razorpay/verify",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = VerifyRazorpayCreditPaymentSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const existingOrder = await prisma.creditPaymentOrder.findUnique({
        where: { razorpayOrderId: body.razorpayOrderId },
      });

      if (!existingOrder || existingOrder.merchantId !== merchantId) {
        throw new NotFoundError("Payment order not found");
      }

      const isValid = verifyRazorpayCheckoutSignature({
        razorpayOrderId: body.razorpayOrderId,
        razorpayPaymentId: body.razorpayPaymentId,
        razorpaySignature: body.razorpaySignature,
      });

      if (!isValid) {
        throw new BadRequestError("Invalid Razorpay payment signature");
      }

      const fulfilled = await fulfillCreditPaymentOrder(
        {
          razorpayOrderId: body.razorpayOrderId,
          razorpayPaymentId: body.razorpayPaymentId,
          razorpaySignature: body.razorpaySignature,
        },
        prisma
      );

      const wallet = await prisma.creditWallet.findUnique({
        where: { id: fulfilled.walletId },
      });

      return {
        wallet,
        balance: fulfilled.balance,
        paymentOrderId: fulfilled.paymentOrderId,
        alreadyProcessed: fulfilled.alreadyProcessed,
      };
    }
  );

  // Razorpay Webhook: Server-to-server payment confirmation (raw body HMAC check)
  await app.register(async function razorpayWebhookScope(scoped) {
    scoped.addContentTypeParser(
      "application/json",
      { parseAs: "buffer" },
      (_req, body, done) => {
        done(null, body);
      }
    );

    scoped.post("/api/v1/webhooks/razorpay", async (request) => {
      const signatureHeader = request.headers["x-razorpay-signature"];
      const signature =
        typeof signatureHeader === "string" ? signatureHeader : "";
      if (!signature) {
        throw new BadRequestError("Missing X-Razorpay-Signature header");
      }

      const rawBody = Buffer.isBuffer(request.body)
        ? request.body
        : Buffer.from(JSON.stringify(request.body ?? {}));

      const isValid = verifyRazorpayWebhookSignature(rawBody, signature);
      if (!isValid) {
        throw new BadRequestError("Invalid Razorpay webhook signature");
      }

      const event = JSON.parse(rawBody.toString("utf8")) as {
        event?: string;
        payload?: {
          payment?: {
            entity?: {
              id?: string;
              order_id?: string;
            };
          };
          order?: {
            entity?: {
              id?: string;
            };
          };
        };
      };

      const paymentEntity = event.payload?.payment?.entity;
      const orderId =
        paymentEntity?.order_id ?? event.payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;

      if (
        (event.event === "payment.captured" || event.event === "order.paid") &&
        orderId &&
        paymentId
      ) {
        const existing = await prisma.creditPaymentOrder.findUnique({
          where: { razorpayOrderId: orderId },
        });
        if (existing) {
          await fulfillCreditPaymentOrder(
            {
              razorpayOrderId: orderId,
              razorpayPaymentId: paymentId,
            },
            prisma
          );
        }
      } else if (event.event === "payment.failed" && orderId) {
        await prisma.creditPaymentOrder.updateMany({
          where: {
            razorpayOrderId: orderId,
            status: "CREATED",
          },
          data: {
            status: "FAILED",
            ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
          },
        });
      }

      return { received: true };
    });
  });
}
