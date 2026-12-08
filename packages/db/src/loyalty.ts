import { LoyaltyProgram, LoyaltyTxType, Prisma } from "@prisma/client";
import type { RewardCatalogItemDto } from "@business-expand/shared";

export interface CalculatedLoyaltyEarn {
  txType: LoyaltyTxType;
  pointsDelta: number;
  cashbackDelta: number;
  note: string;
}

/**
 * Calculates points or cashback earned for an order under the active LoyaltyProgram.
 */
export function calculateLoyaltyEarn(
  program: LoyaltyProgram,
  orderAmount: number,
  customerLifetimeSpentBeforeOrder: number
): CalculatedLoyaltyEarn | null {
  if (!program.isActive || orderAmount <= 0) {
    return null;
  }

  const rules = (program.rulesConfig ?? {}) as Record<string, unknown>;
  const minOrderAmount = Number(rules.minOrderAmount ?? 0);
  if (orderAmount < minOrderAmount) {
    return null;
  }

  if (program.type === "CASHBACK") {
    let percent = Number(rules.percent ?? 0);

    if (program.cashbackMode === "LIFETIME_SPENT" && Array.isArray(rules.tiers)) {
      const lifetime = customerLifetimeSpentBeforeOrder + orderAmount;
      const matchingTiers = (
        rules.tiers as Array<{
          minLifetimeSpend?: number;
          minLifetimeSpent?: number;
          percent?: number;
        }>
      )
        .filter((t) => lifetime >= Number(t.minLifetimeSpend ?? t.minLifetimeSpent ?? 0))
        .sort(
          (a, b) =>
            Number(b.minLifetimeSpend ?? b.minLifetimeSpent ?? 0) -
            Number(a.minLifetimeSpend ?? a.minLifetimeSpent ?? 0)
        );
      if (matchingTiers.length > 0) {
        percent = Number(matchingTiers[0].percent ?? percent);
      }
    }

    const cashbackDelta = Math.round(orderAmount * (percent / 100) * 100) / 100;
    if (cashbackDelta <= 0) return null;

    return {
      txType: LoyaltyTxType.CASHBACK_CREDIT,
      pointsDelta: 0,
      cashbackDelta,
      note: `${percent}% cashback on order of ₹${orderAmount}`,
    };
  }

  if (program.type === "AMOUNT_SPENT") {
    const spendUnit = Math.max(1, Number(rules.spendUnit ?? 1));
    const pointsPerUnit = Math.max(0, Math.floor(Number(rules.pointsPerUnit ?? 1)));
    const pointsDelta = Math.floor(orderAmount / spendUnit) * pointsPerUnit;
    if (pointsDelta <= 0) return null;

    return {
      txType: LoyaltyTxType.EARN,
      pointsDelta,
      cashbackDelta: 0,
      note: `Earned ${pointsDelta} pts (${pointsPerUnit} pts per ₹${spendUnit})`,
    };
  }

  if (program.type === "VISIT_MADE") {
    const pointsPerVisit = Math.max(0, Math.floor(Number(rules.pointsPerVisit ?? 1)));
    if (pointsPerVisit <= 0) return null;

    return {
      txType: LoyaltyTxType.EARN,
      pointsDelta: pointsPerVisit,
      cashbackDelta: 0,
      note: `Visit reward (+${pointsPerVisit} pts)`,
    };
  }

  return null;
}

export class LoyaltyRedemptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoyaltyRedemptionError";
  }
}

export interface RedeemLoyaltyParams {
  merchantId: string;
  customerId: string;
  rewardId?: string;
  pointsToRedeem?: number;
  cashbackToRedeem?: number;
  orderAmount?: number;
  note?: string;
}

/**
 * Atomically redeems points or cashback for a customer and records an immutable LoyaltyTransaction.
 */
export async function redeemLoyaltyInTx(
  tx: Prisma.TransactionClient,
  params: RedeemLoyaltyParams
) {
  const customer = await tx.customer.findFirst({
    where: { id: params.customerId, merchantId: params.merchantId },
  });
  if (!customer) {
    throw new LoyaltyRedemptionError("Customer not found for merchant");
  }

  let pointsCost = params.pointsToRedeem ?? 0;
  let cashbackCost = params.cashbackToRedeem ?? 0;
  let resolvedNote = params.note ?? "";

  if (params.rewardId) {
    const program = await tx.loyaltyProgram.findFirst({
      where: { merchantId: params.merchantId, isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    const catalog = Array.isArray(program?.rewardsCatalog)
      ? (program?.rewardsCatalog as unknown as RewardCatalogItemDto[])
      : [];
    const reward = catalog.find((r) => r.id === params.rewardId && r.isActive !== false);
    if (!reward) {
      throw new LoyaltyRedemptionError("Reward not found or inactive");
    }
    if (reward.minOrderAmount && (params.orderAmount ?? 0) < reward.minOrderAmount) {
      throw new LoyaltyRedemptionError(
        `Minimum order amount of ₹${reward.minOrderAmount} required for this reward`
      );
    }
    pointsCost = reward.pointsCost ?? pointsCost;
    cashbackCost = reward.cashbackCost ?? cashbackCost;
    resolvedNote = resolvedNote || `Redeemed reward: ${reward.title}`;
  }

  if (pointsCost <= 0 && cashbackCost <= 0) {
    throw new LoyaltyRedemptionError(
      "Must specify rewardId, pointsToRedeem, or cashbackToRedeem"
    );
  }

  if (pointsCost > 0 && cashbackCost > 0) {
    throw new LoyaltyRedemptionError("Cannot redeem points and cashback in one step");
  }

  if (pointsCost > 0) {
    const updated = await tx.customer.updateMany({
      where: {
        id: customer.id,
        merchantId: params.merchantId,
        pointsBalance: { gte: pointsCost },
      },
      data: {
        pointsBalance: { decrement: pointsCost },
      },
    });
    if (updated.count === 0) {
      throw new LoyaltyRedemptionError(
        `Insufficient points balance (available: ${customer.pointsBalance}, required: ${pointsCost})`
      );
    }
  } else {
    const updated = await tx.customer.updateMany({
      where: {
        id: customer.id,
        merchantId: params.merchantId,
        cashbackBalance: { gte: cashbackCost },
      },
      data: {
        cashbackBalance: { decrement: cashbackCost },
      },
    });
    if (updated.count === 0) {
      throw new LoyaltyRedemptionError(
        `Insufficient cashback balance (available: ₹${customer.cashbackBalance}, required: ₹${cashbackCost})`
      );
    }
  }

  const transaction = await tx.loyaltyTransaction.create({
    data: {
      merchantId: params.merchantId,
      customerId: customer.id,
      txType: pointsCost > 0 ? LoyaltyTxType.REDEEM : LoyaltyTxType.CASHBACK_REDEEM,
      pointsDelta: pointsCost > 0 ? -pointsCost : 0,
      cashbackDelta: cashbackCost > 0 ? -cashbackCost : 0,
      revenueImpact: params.orderAmount ?? 0,
      note:
        resolvedNote ||
        (pointsCost > 0
          ? `Redeemed ${pointsCost} points`
          : `Redeemed ₹${cashbackCost} cashback`),
    },
  });

  const updatedCustomer = await tx.customer.findUniqueOrThrow({
    where: { id: customer.id },
  });

  return { transaction, customer: updatedCustomer };
}
