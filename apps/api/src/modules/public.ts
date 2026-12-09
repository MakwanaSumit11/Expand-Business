import crypto from "node:crypto";
import {
  generateReferralCode,
  prisma,
  redeemLoyaltyInTx,
} from "@business-expand/db";
import {
  normalizePhone,
  PublicCheckinSchema,
  PublicRedeemSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { BadRequestError, NotFoundError } from "../lib/errors.js";

async function findMerchantBySlugOrThrow(storeSlug: string) {
  const merchant = await prisma.merchant.findUnique({
    where: { slug: storeSlug },
    include: {
      loyaltyPrograms: {
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
    },
  });
  if (!merchant) {
    throw new NotFoundError("Store not found");
  }
  return merchant;
}

function toPublicMerchant(
  merchant: Awaited<ReturnType<typeof findMerchantBySlugOrThrow>>
) {
  return {
    id: merchant.id,
    name: merchant.name,
    slug: merchant.slug,
    logoUrl: merchant.logoUrl,
    bannerUrl: merchant.bannerUrl,
    primaryColor: merchant.primaryColor,
    currency: merchant.currency,
    googleReviewUrl: merchant.googleReviewUrl,
    loyaltyProgram: merchant.loyaltyPrograms[0] ?? null,
  };
}

export async function registerPublicRoutes(app: FastifyInstance) {
  // List available stores for the customer microsite landing portal
  app.get("/api/v1/public", async () => {
    const stores = await prisma.merchant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        primaryColor: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return { stores };
  });

  // Store metadata for public customer microsite rendering
  app.get("/api/v1/public/:storeSlug", async (request) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const merchant = await findMerchantBySlugOrThrow(storeSlug);
    return { merchant: toPublicMerchant(merchant) };
  });

  // BE-08: Customer QR Check-in
  app.post("/api/v1/public/:storeSlug/checkin", async (request, reply) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const body = PublicCheckinSchema.parse(request.body);
    const merchant = await findMerchantBySlugOrThrow(storeSlug);

    const { phone, isValid } = normalizePhone(body.phone);
    if (!phone) {
      throw new BadRequestError("Valid phone number is required");
    }

    let qrCodeId: string | undefined;
    if (body.qrShortCode) {
      const qr = await prisma.qrCode.findFirst({
        where: { merchantId: merchant.id, shortCode: body.qrShortCode },
      });
      qrCodeId = qr?.id;
    }

    const existing = await prisma.customer.findUnique({
      where: { merchantId_phone: { merchantId: merchant.id, phone } },
    });

    const customer = await prisma.customer.upsert({
      where: { merchantId_phone: { merchantId: merchant.id, phone } },
      create: {
        merchantId: merchant.id,
        phone,
        isPhoneValid: isValid,
        name: body.name?.trim() || null,
        email: body.email?.trim() || null,
        referralCode: generateReferralCode(body.name ?? phone),
        capturedByQrCodeId: qrCodeId ?? null,
        lastVisitAt: new Date(),
      },
      update: {
        isPhoneValid: isValid,
        ...(body.name?.trim() && !existing?.name ? { name: body.name.trim() } : {}),
        ...(body.email?.trim() && !existing?.email ? { email: body.email.trim() } : {}),
        ...(qrCodeId && !existing?.capturedByQrCodeId
          ? { capturedByQrCodeId: qrCodeId }
          : {}),
      },
      include: {
        loyaltyTransactions: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    return reply.status(existing ? 200 : 201).send({
      created: !existing,
      customer,
      merchant: toPublicMerchant(merchant),
    });
  });

  // BE-08: Customer Wallet Lookup
  app.get("/api/v1/public/:storeSlug/wallet", async (request) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const query = request.query as { phone?: string };
    if (!query.phone) {
      throw new BadRequestError("phone query parameter is required");
    }

    const merchant = await findMerchantBySlugOrThrow(storeSlug);
    const { phone } = normalizePhone(query.phone);

    const customer = await prisma.customer.findUnique({
      where: { merchantId_phone: { merchantId: merchant.id, phone } },
      include: {
        loyaltyTransactions: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!customer) {
      throw new NotFoundError("Customer wallet not found for this phone number");
    }

    return {
      customer,
      merchant: toPublicMerchant(merchant),
    };
  });

  // BE-08: Public Reward Redemption
  app.post("/api/v1/public/:storeSlug/redeem", async (request) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const body = PublicRedeemSchema.parse(request.body);
    const merchant = await findMerchantBySlugOrThrow(storeSlug);
    const { phone } = normalizePhone(body.phone);

    const customer = await prisma.customer.findUnique({
      where: { merchantId_phone: { merchantId: merchant.id, phone } },
    });
    if (!customer) {
      throw new NotFoundError("Customer not found for this phone number");
    }

    const result = await prisma.$transaction((tx) =>
      redeemLoyaltyInTx(tx, {
        merchantId: merchant.id,
        customerId: customer.id,
        rewardId: body.rewardId,
        pointsToRedeem: body.pointsToRedeem,
        cashbackToRedeem: body.cashbackToRedeem ?? body.cashbackAmount,
        note: body.note ?? "Redeemed via customer wallet",
      })
    );

    const transactions = await prisma.loyaltyTransaction.findMany({
      where: { merchantId: merchant.id, customerId: customer.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    const redemptionCode = `RDM-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    return {
      ...result,
      transactions,
      merchant: toPublicMerchant(merchant),
      redemptionCode,
    };
  });
}
