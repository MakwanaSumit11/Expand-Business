import {
  computeLifecycleStage,
  generateReferralCode,
  prisma,
  type Customer,
  type LoyaltyTransaction,
  type Order,
} from "@reelo/db";
import { normalizePhone, type RecordOrderInput } from "@reelo/shared";

export interface CustomerWithHistory extends Customer {
  orders: Order[];
  loyaltyTransactions: LoyaltyTransaction[];
}

export interface RecordOrderResult {
  order: Order;
  customer: CustomerWithHistory;
  idempotentDuplicate: boolean;
}

/**
 * Sprint 1 order ingestion pipeline for manual bill entry and CSV order import.
 * Handles idempotency via (merchantId, externalPosId), phone normalization,
 * customer upsert, visitCount/totalSpent/lastVisitAt updates, and lifecycle progression.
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
      };
    }
  }

  return prisma.$transaction(async (tx) => {
    let customer = await tx.customer.findUnique({
      where: { merchantId_phone: { merchantId, phone } },
    });

    if (!customer) {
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
        orderedAt,
      },
    });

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
    };
  });
}
