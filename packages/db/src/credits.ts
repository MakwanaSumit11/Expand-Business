import { MessageChannel, Prisma } from "@prisma/client";
import { prisma } from "./index.js";

export const ALL_MESSAGE_CHANNELS: MessageChannel[] = [
  MessageChannel.SMS,
  MessageChannel.EMAIL,
  MessageChannel.WHATSAPP_UTILITY,
  MessageChannel.WHATSAPP_MARKETING,
];

export class InsufficientCreditsError extends Error {
  readonly channel: MessageChannel;
  readonly required: number;
  readonly available: number;

  constructor(channel: MessageChannel, required: number, available: number) {
    super(
      `Insufficient ${channel} credits: required ${required}, available ${available}`
    );
    this.name = "InsufficientCreditsError";
    this.channel = channel;
    this.required = required;
    this.available = available;
  }
}

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Ensures all 4 credit wallet buckets exist for a merchant, creating any missing
 * ones with 100 trial credits and logging TRIAL_GRANT transactions.
 */
export async function ensureTrialWallets(
  db: DbClient,
  merchantId: string
): Promise<void> {
  for (const channel of ALL_MESSAGE_CHANNELS) {
    const existing = await db.creditWallet.findUnique({
      where: { merchantId_channel: { merchantId, channel } },
    });
    if (!existing) {
      const wallet = await db.creditWallet.create({
        data: {
          merchantId,
          channel,
          balance: 100,
        },
      });
      await db.creditTransaction.create({
        data: {
          walletId: wallet.id,
          delta: 100,
          reason: "TRIAL_GRANT",
        },
      });
    }
  }
}

/**
 * Atomically deducts `count` credits from the merchant's channel wallet.
 * If auto-refill is enabled and post-deduction balance drops below `autoRefillMin`,
 * triggers an automatic top-up within the same database transaction.
 */
export async function deductCreditsAtomic(
  merchantId: string,
  channel: MessageChannel,
  count: number,
  reason = "CAMPAIGN_SEND",
  db: typeof prisma = prisma
): Promise<{ balance: number; autoRefilled: boolean }> {
  if (count <= 0) {
    const wallet = await db.creditWallet.findUnique({
      where: { merchantId_channel: { merchantId, channel } },
    });
    return { balance: wallet?.balance ?? 0, autoRefilled: false };
  }

  return db.$transaction(async (tx) => {
    const wallet = await tx.creditWallet.findUnique({
      where: { merchantId_channel: { merchantId, channel } },
    });

    if (!wallet) {
      throw new InsufficientCreditsError(channel, count, 0);
    }

    // If auto-refill is enabled and current balance is too low, top up first so send succeeds.
    let workingBalance = wallet.balance;
    let autoRefilled = false;

    if (workingBalance < count && wallet.autoRefillEnabled && wallet.autoRefillAmount > 0) {
      const refillsNeeded = Math.ceil((count - workingBalance) / wallet.autoRefillAmount);
      const topUp = refillsNeeded * wallet.autoRefillAmount;
      await tx.creditWallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: topUp } },
      });
      await tx.creditTransaction.create({
        data: {
          walletId: wallet.id,
          delta: topUp,
          reason: "AUTO_REFILL",
        },
      });
      workingBalance += topUp;
      autoRefilled = true;
    }

    // Conditional atomic decrement prevents race-condition negative balances.
    const updatedCount = await tx.creditWallet.updateMany({
      where: {
        id: wallet.id,
        balance: { gte: count },
      },
      data: {
        balance: { decrement: count },
      },
    });

    if (updatedCount.count === 0) {
      const latest = await tx.creditWallet.findUnique({ where: { id: wallet.id } });
      throw new InsufficientCreditsError(channel, count, latest?.balance ?? 0);
    }

    await tx.creditTransaction.create({
      data: {
        walletId: wallet.id,
        delta: -count,
        reason,
      },
    });

    let finalBalance = workingBalance - count;

    if (wallet.autoRefillEnabled && finalBalance < wallet.autoRefillMin && wallet.autoRefillAmount > 0) {
      await tx.creditWallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: wallet.autoRefillAmount } },
      });
      await tx.creditTransaction.create({
        data: {
          walletId: wallet.id,
          delta: wallet.autoRefillAmount,
          reason: "AUTO_REFILL",
        },
      });
      finalBalance += wallet.autoRefillAmount;
      autoRefilled = true;
    }

    return { balance: finalBalance, autoRefilled };
  });
}

/**
 * Atomically refills `amount` credits into the merchant's channel wallet.
 */
export async function refillCreditsAtomic(
  merchantId: string,
  channel: MessageChannel,
  amount: number,
  reason = "MANUAL_REFILL",
  db: typeof prisma = prisma
): Promise<{ balance: number; walletId: string }> {
  if (amount <= 0) {
    throw new Error("Refill amount must be positive");
  }

  return db.$transaction(async (tx) => {
    await ensureTrialWallets(tx, merchantId);
    const wallet = await tx.creditWallet.update({
      where: { merchantId_channel: { merchantId, channel } },
      data: { balance: { increment: amount } },
    });
    await tx.creditTransaction.create({
      data: {
        walletId: wallet.id,
        delta: amount,
        reason,
      },
    });
    return { balance: wallet.balance, walletId: wallet.id };
  });
}

/**
 * Atomically refunds `count` credits back to a merchant's channel wallet.
 */
export async function refundCreditsAtomic(
  merchantId: string,
  channel: MessageChannel,
  count: number,
  reason = "REFUND",
  db: typeof prisma = prisma
): Promise<{ balance: number }> {
  if (count <= 0) {
    return { balance: 0 };
  }
  const result = await refillCreditsAtomic(merchantId, channel, count, reason, db);
  return { balance: result.balance };
}

/**
 * Idempotently marks a Razorpay CreditPaymentOrder as PAID and credits the
 * merchant's channel wallet inside a single database transaction.
 */
export async function fulfillCreditPaymentOrder(
  params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string | null;
  },
  db: typeof prisma = prisma
): Promise<{
  paymentOrderId: string;
  merchantId: string;
  channel: MessageChannel;
  walletId: string;
  balance: number;
  alreadyProcessed: boolean;
}> {
  return db.$transaction(async (tx) => {
    const order = await tx.creditPaymentOrder.findUnique({
      where: { razorpayOrderId: params.razorpayOrderId },
    });

    if (!order) {
      throw new Error(`Payment order not found for ${params.razorpayOrderId}`);
    }

    await ensureTrialWallets(tx, order.merchantId);

    if (order.status === "PAID") {
      const existingWallet = await tx.creditWallet.findUnique({
        where: {
          merchantId_channel: {
            merchantId: order.merchantId,
            channel: order.channel,
          },
        },
      });
      return {
        paymentOrderId: order.id,
        merchantId: order.merchantId,
        channel: order.channel,
        walletId: existingWallet?.id ?? "",
        balance: existingWallet?.balance ?? 0,
        alreadyProcessed: true,
      };
    }

    // Conditional update ensures concurrent verify + webhook cannot double-credit.
    const claimed = await tx.creditPaymentOrder.updateMany({
      where: {
        id: order.id,
        status: { not: "PAID" },
      },
      data: {
        status: "PAID",
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature !== undefined
          ? { razorpaySignature: params.razorpaySignature }
          : {}),
        paidAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      const existingWallet = await tx.creditWallet.findUnique({
        where: {
          merchantId_channel: {
            merchantId: order.merchantId,
            channel: order.channel,
          },
        },
      });
      return {
        paymentOrderId: order.id,
        merchantId: order.merchantId,
        channel: order.channel,
        walletId: existingWallet?.id ?? "",
        balance: existingWallet?.balance ?? 0,
        alreadyProcessed: true,
      };
    }

    const wallet = await tx.creditWallet.update({
      where: {
        merchantId_channel: {
          merchantId: order.merchantId,
          channel: order.channel,
        },
      },
      data: { balance: { increment: order.creditsAmount } },
    });

    await tx.creditTransaction.create({
      data: {
        walletId: wallet.id,
        delta: order.creditsAmount,
        reason: "RAZORPAY_TOPUP",
      },
    });

    return {
      paymentOrderId: order.id,
      merchantId: order.merchantId,
      channel: order.channel,
      walletId: wallet.id,
      balance: wallet.balance,
      alreadyProcessed: false,
    };
  });
}
