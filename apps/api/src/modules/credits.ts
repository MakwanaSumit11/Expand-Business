import {
  ALL_MESSAGE_CHANNELS,
  ensureTrialWallets,
  prisma,
  refillCreditsAtomic,
} from "@business-expand/db";
import {
  AutoRefillSettingsSchema,
  RefillCreditsSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";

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
}
