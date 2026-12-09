import {
  calculateLoyaltyEarn,
  computeLifecycleStage,
  generateReferralCode,
  prisma,
  type Customer,
  type LoyaltyTransaction,
  type Order,
} from "@business-expand/db";
import { normalizePhone, type RecordOrderInput } from "@business-expand/shared";
import { triggerAutoCampaignEvent } from "./auto-campaign.service.js";
import { attributeOrderToRecentCampaign } from "./campaign.service.js";

export interface CustomerWithHistory extends Customer {
  orders: Order[];
  loyaltyTransactions: LoyaltyTransaction[];
}

export interface RecordOrderResult {
  order: Order;
  customer: CustomerWithHistory;
  idempotentDuplicate: boolean;
  loyaltyEarned: {
    pointsDelta: number;
    cashbackDelta: number;
    txType: string;
  } | null;
}

/**
 * Order ingestion pipeline (Sprint 1 + Sprint 2 Loyalty Ledger):
 * Handles idempotency via (merchantId, externalPosId), phone normalization,
 * customer upsert, visitCount/totalSpent/lastVisitAt updates, lifecycle progression,
 * and automatic LoyaltyTransaction earning (BE-06).
 */
export async function recordOrderForMerchant(
  merchantId: string,
  input: RecordOrderInput & { customerEmail?: string }
): Promise<RecordOrderResult> {
  const { phone, isValid } = normalizePhone(input.phone);
  const orderedAt = input.orderedAt ? new Date(input.orderedAt) : new Date();

  if (input.externalPosId) {
    const existingOrder = await prisma.order.findUnique({
      where: {
        merchantId_externalPosId: {
          merchantId,
          externalPosId: input.externalPosId,
        },
      },
      include: {
        customer: {
          include: {
            orders: { orderBy: { orderedAt: "desc" }, take: 50 },
            loyaltyTransactions: { orderBy: { createdAt: "desc" }, take: 50 },
          },
        },
      },
    });

    if (existingOrder && existingOrder.customer) {
      return {
        order: existingOrder,
        customer: existingOrder.customer,
        idempotentDuplicate: true,
        loyaltyEarned: null,
      };
    }
  }

  let isNewCustomer = false;

  const result = await prisma.$transaction(async (tx) => {
    let customer = await tx.customer.findUnique({
      where: { merchantId_phone: { merchantId, phone } },
    });

    const lifetimeBefore = customer?.totalSpent ?? 0;

    if (!customer) {
      isNewCustomer = true;
      customer = await tx.customer.create({
        data: {
          merchantId,
          phone,
          isPhoneValid: isValid,
          name: input.customerName ?? null,
          email: input.customerEmail ?? null,
          visitCount: 1,
          totalSpent: input.amount,
          lastVisitAt: orderedAt,
          lifecycleStage: "NEW",
          referralCode: generateReferralCode(input.customerName ?? phone),
          capturedByQrCodeId: input.qrCodeId ?? null,
        },
      });
    } else {
      const nextVisitCount = customer.visitCount + 1;
      const latestVisitAt =
        !customer.lastVisitAt || orderedAt > customer.lastVisitAt
          ? orderedAt
          : customer.lastVisitAt;
      const nextStage = computeLifecycleStage(nextVisitCount, latestVisitAt);

      customer = await tx.customer.update({
        where: { id: customer.id },
        data: {
          ...(input.customerName && !customer.name ? { name: input.customerName } : {}),
          ...(input.customerEmail && !customer.email ? { email: input.customerEmail } : {}),
          isPhoneValid: isValid,
          visitCount: nextVisitCount,
          totalSpent: { increment: input.amount },
          lastVisitAt: latestVisitAt,
          lifecycleStage: nextStage,
          ...(!customer.referralCode
            ? { referralCode: generateReferralCode(customer.name ?? phone) }
            : {}),
        },
      });
    }

    const order = await tx.order.create({
      data: {
        merchantId,
        customerId: customer.id,
        externalPosId: input.externalPosId ?? null,
        amount: input.amount,
        source: input.source,
        qrCodeId: input.qrCodeId ?? null,
        orderedAt,
      },
    });

    // Calculate & credit loyalty points/cashback (BE-06)
    const activeProgram = await tx.loyaltyProgram.findFirst({
      where: { merchantId, isActive: true },
      orderBy: { updatedAt: "desc" },
    });

    let loyaltyEarned: RecordOrderResult["loyaltyEarned"] = null;
    if (activeProgram) {
      const earned = calculateLoyaltyEarn(activeProgram, input.amount, lifetimeBefore);
      if (earned) {
        await tx.loyaltyTransaction.create({
          data: {
            merchantId,
            customerId: customer.id,
            orderId: order.id,
            txType: earned.txType,
            pointsDelta: earned.pointsDelta,
            cashbackDelta: earned.cashbackDelta,
            revenueImpact: input.amount,
            note: earned.note,
          },
        });

        await tx.customer.update({
          where: { id: customer.id },
          data: {
            ...(earned.pointsDelta > 0
              ? { pointsBalance: { increment: earned.pointsDelta } }
              : {}),
            ...(earned.cashbackDelta > 0
              ? { cashbackBalance: { increment: earned.cashbackDelta } }
              : {}),
          },
        });

        loyaltyEarned = {
          pointsDelta: earned.pointsDelta,
          cashbackDelta: earned.cashbackDelta,
          txType: earned.txType,
        };
      }
    }

    const fullCustomer = await tx.customer.findUniqueOrThrow({
      where: { id: customer.id },
      include: {
        orders: { orderBy: { orderedAt: "desc" }, take: 50 },
        loyaltyTransactions: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });

    return {
      order,
      customer: fullCustomer,
      idempotentDuplicate: false,
      loyaltyEarned,
    };
  });

  // Sprint 4: 7-day campaign attribution + WELCOME / POST_VISIT auto-campaigns
  try {
    await attributeOrderToRecentCampaign(
      merchantId,
      result.customer.id,
      result.order.id,
      input.amount,
      orderedAt
    );
    if (isNewCustomer) {
      await triggerAutoCampaignEvent({
        merchantId,
        customerId: result.customer.id,
        trigger: "WELCOME",
      });
    }
    await triggerAutoCampaignEvent({
      merchantId,
      customerId: result.customer.id,
      trigger: "POST_VISIT",
    });
  } catch {
    // Non-blocking post-order side effects
  }

  return result;
}
