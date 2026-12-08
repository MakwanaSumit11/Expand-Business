import { prisma, redeemLoyaltyInTx } from "@business-expand/db";
import {
  normalizePhone,
  RedeemLoyaltySchema,
  UpsertLoyaltyProgramSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";

export async function registerLoyaltyRoutes(app: FastifyInstance) {
  app.get("/api/v1/loyalty", { preHandler: [requireAuth] }, async (request) => {
    const merchantId = request.auth.merchantId;

    const [activeProgram, programs, redemptionCount, totalEarnCount] = await Promise.all([
      prisma.loyaltyProgram.findFirst({
        where: { merchantId, isActive: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.loyaltyProgram.findMany({
        where: { merchantId },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.loyaltyTransaction.count({
        where: { merchantId, txType: { in: ["REDEEM", "CASHBACK_REDEEM"] } },
      }),
      prisma.loyaltyTransaction.count({
        where: { merchantId, txType: { in: ["EARN", "CASHBACK_CREDIT"] } },
      }),
    ]);

    return {
      program: activeProgram,
      programs,
      stats: {
        redemptionCount,
        totalEarnCount,
      },
    };
  });

  const upsertHandler = async (request: { auth: { merchantId: string }; body: unknown }) => {
    const body = UpsertLoyaltyProgramSchema.parse(request.body);

    if (body.type === "CASHBACK") {
      const mode = body.cashbackMode ?? "BASIC";
      if (mode === "BASIC" && !body.rulesConfig.percent) {
        throw new BadRequestError("Cashback BASIC mode requires rulesConfig.percent");
      }
      if (
        mode === "LIFETIME_SPENT" &&
        (!body.rulesConfig.tiers || body.rulesConfig.tiers.length === 0) &&
        !body.rulesConfig.percent
      ) {
        throw new BadRequestError(
          "Cashback LIFETIME_SPENT mode requires rulesConfig.tiers"
        );
      }
    }

    const program = await prisma.$transaction(async (tx) => {
      if (body.isActive) {
        await tx.loyaltyProgram.updateMany({
          where: { merchantId: request.auth.merchantId, isActive: true },
          data: { isActive: false },
        });
      }

      const existingSameType = await tx.loyaltyProgram.findFirst({
        where: { merchantId: request.auth.merchantId, type: body.type },
        orderBy: { updatedAt: "desc" },
      });

      if (existingSameType) {
        return tx.loyaltyProgram.update({
          where: { id: existingSameType.id },
          data: {
            cashbackMode: body.type === "CASHBACK" ? (body.cashbackMode ?? "BASIC") : null,
            isActive: body.isActive,
            rulesConfig: body.rulesConfig,
            rewardsCatalog: body.rewardsCatalog,
          },
        });
      }

      return tx.loyaltyProgram.create({
        data: {
          merchantId: request.auth.merchantId,
          type: body.type,
          cashbackMode: body.type === "CASHBACK" ? (body.cashbackMode ?? "BASIC") : null,
          isActive: body.isActive,
          rulesConfig: body.rulesConfig,
          rewardsCatalog: body.rewardsCatalog,
        },
      });
    });

    return { program };
  };

  app.post("/api/v1/loyalty", { preHandler: [requireAuth] }, async (request, reply) => {
    const res = await upsertHandler(request);
    return reply.status(201).send(res);
  });

  app.put("/api/v1/loyalty", { preHandler: [requireAuth] }, async (request) => {
    return upsertHandler(request);
  });

  app.post(
    "/api/v1/loyalty/redeem",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = RedeemLoyaltySchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      let customerId = body.customerId;
      if (!customerId) {
        if (!body.phone) {
          throw new BadRequestError("Provide either customerId or phone");
        }
        const { phone } = normalizePhone(body.phone);
        const customer = await prisma.customer.findUnique({
          where: { merchantId_phone: { merchantId, phone } },
        });
        if (!customer) {
          throw new NotFoundError("Customer not found for phone number");
        }
        customerId = customer.id;
      }

      const result = await prisma.$transaction((tx) =>
        redeemLoyaltyInTx(tx, {
          merchantId,
          customerId,
          rewardId: body.rewardId,
          pointsToRedeem: body.pointsToRedeem,
          cashbackToRedeem: body.cashbackToRedeem,
          orderAmount: body.orderAmount,
          note: body.note,
        })
      );

      return result;
    }
  );
}
