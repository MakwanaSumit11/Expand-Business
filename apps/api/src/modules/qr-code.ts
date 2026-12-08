import crypto from "node:crypto";
import { prisma } from "@business-expand/db";
import { CreateQrCodeSchema } from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";

function buildTargetUrl(slug: string, purpose: string, shortCode: string): string {
  const baseUrl = (
    process.env.NEXT_PUBLIC_CUSTOMER_APP_URL ?? "http://localhost:3001"
  ).replace(/\/$/, "");

  if (purpose === "FEEDBACK") {
    return `${baseUrl}/${slug}/feedback?qr=${shortCode}`;
  }
  if (purpose === "REFERRAL") {
    return `${baseUrl}/${slug}/refer?qr=${shortCode}`;
  }
  return `${baseUrl}/${slug}?qr=${shortCode}`;
}

export async function registerQrCodeRoutes(app: FastifyInstance) {
  app.get("/api/v1/qr-codes", { preHandler: [requireAuth] }, async (request) => {
    const merchant = await prisma.merchant.findUnique({
      where: { id: request.auth.merchantId },
      select: { slug: true },
    });
    if (!merchant) {
      throw new NotFoundError("Merchant not found");
    }

    const items = await prisma.qrCode.findMany({
      where: { merchantId: request.auth.merchantId },
      orderBy: { createdAt: "desc" },
    });

    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(
      /\/$/,
      ""
    );

    return {
      items: items.map((qr) => ({
        ...qr,
        shortUrl: `${apiBase}/q/${qr.shortCode}`,
        targetUrl: buildTargetUrl(merchant.slug, qr.purpose, qr.shortCode),
      })),
    };
  });

  app.post("/api/v1/qr-codes", { preHandler: [requireAuth] }, async (request, reply) => {
    const body = CreateQrCodeSchema.parse(request.body);
    const merchant = await prisma.merchant.findUnique({
      where: { id: request.auth.merchantId },
      select: { slug: true },
    });
    if (!merchant) {
      throw new NotFoundError("Merchant not found");
    }

    const shortCode = crypto.randomBytes(4).toString("hex");
    const qrCode = await prisma.qrCode.create({
      data: {
        merchantId: request.auth.merchantId,
        label: body.label.trim(),
        purpose: body.purpose,
        shortCode,
      },
    });

    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(
      /\/$/,
      ""
    );

    return reply.status(201).send({
      qrCode: {
        ...qrCode,
        shortUrl: `${apiBase}/q/${qrCode.shortCode}`,
        targetUrl: buildTargetUrl(merchant.slug, qrCode.purpose, qrCode.shortCode),
      },
    });
  });

  app.delete("/api/v1/qr-codes/:id", { preHandler: [requireAuth] }, async (request) => {
    const { id } = request.params as { id: string };
    const existing = await prisma.qrCode.findFirst({
      where: { id, merchantId: request.auth.merchantId },
    });
    if (!existing) {
      throw new NotFoundError("QR Code not found");
    }

    await prisma.qrCode.delete({ where: { id } });
    return { deleted: true, id };
  });

  // Public scan counter & redirect
  app.get("/q/:shortCode", async (request, reply) => {
    const { shortCode } = request.params as { shortCode: string };

    const qrCode = await prisma.qrCode.findUnique({
      where: { shortCode },
      include: { merchant: { select: { slug: true } } },
    });

    if (!qrCode) {
      throw new NotFoundError("QR link not found");
    }

    await prisma.qrCode.update({
      where: { id: qrCode.id },
      data: { scanCount: { increment: 1 } },
    });

    const targetUrl = buildTargetUrl(qrCode.merchant.slug, qrCode.purpose, qrCode.shortCode);
    return reply.redirect(targetUrl);
  });
}
