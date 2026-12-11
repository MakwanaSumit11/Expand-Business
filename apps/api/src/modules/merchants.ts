import crypto from "node:crypto";
import { prisma } from "@business-expand/db";
import {
  UpdateBusinessHoursSchema,
  UpdateMerchantSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";

function normalizeNullableUrl(val?: string | null): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val.trim() === "") return null;
  return val.trim();
}

export async function registerMerchantRoutes(app: FastifyInstance) {
  app.get("/api/v1/merchants/me", { preHandler: [requireAuth] }, async (request) => {
    const merchant = await prisma.merchant.findUnique({
      where: { id: request.auth.merchantId },
      include: {
        businessHours: { orderBy: { dayOfWeek: "asc" } },
      },
    });
    if (!merchant) {
      throw new NotFoundError("Merchant not found");
    }

    return merchant;
  });

  app.put("/api/v1/merchants/me", { preHandler: [requireAuth] }, async (request) => {
    const body = UpdateMerchantSchema.parse(request.body);

    const updated = await prisma.merchant.update({
      where: { id: request.auth.merchantId },
      data: {
        name: body.name.trim(),
        ...(body.logoUrl !== undefined
          ? { logoUrl: normalizeNullableUrl(body.logoUrl) }
          : {}),
        ...(body.bannerUrl !== undefined
          ? { bannerUrl: normalizeNullableUrl(body.bannerUrl) }
          : {}),
        primaryColor: body.primaryColor,
        currency: body.currency,
        timezone: body.timezone,
        ...(body.googleReviewUrl !== undefined
          ? { googleReviewUrl: normalizeNullableUrl(body.googleReviewUrl) }
          : {}),
        ...(body.address !== undefined
          ? { address: normalizeNullableUrl(body.address) }
          : {}),
      },
      include: {
        businessHours: { orderBy: { dayOfWeek: "asc" } },
      },
    });

    return updated;
  });

  app.put(
    "/api/v1/merchants/business-hours",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = UpdateBusinessHoursSchema.parse(request.body);

      const saved = await prisma.$transaction(async (tx) => {
        for (const item of body.hours) {
          await tx.businessHours.upsert({
            where: {
              merchantId_dayOfWeek: {
                merchantId: request.auth.merchantId,
                dayOfWeek: item.dayOfWeek,
              },
            },
            create: {
              merchantId: request.auth.merchantId,
              dayOfWeek: item.dayOfWeek,
              openTime: item.openTime,
              closeTime: item.closeTime,
              isClosed: item.isClosed,
            },
            update: {
              openTime: item.openTime,
              closeTime: item.closeTime,
              isClosed: item.isClosed,
            },
          });
        }

        return tx.businessHours.findMany({
          where: { merchantId: request.auth.merchantId },
          orderBy: { dayOfWeek: "asc" },
        });
      });

      return saved;
    }
  );

  app.post(
    "/api/v1/merchants/pos-key/rotate",
    { preHandler: [requireAuth] },
    async (request) => {
      const posApiKey = `pos_${crypto.randomBytes(18).toString("hex")}`;
      return prisma.merchant.update({
        where: { id: request.auth.merchantId },
        data: { posApiKey },
        select: { id: true, posApiKey: true },
      });
    }
  );
}
