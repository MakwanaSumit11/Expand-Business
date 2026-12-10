import { generateReferralCode, Prisma, prisma } from "@business-expand/db";
import {
  ClaimReferralSchema,
  normalizePhone,
  UpdateReferralRulesSchema,
  type ReferralRulesDto,
  type ReferralSummaryDto,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, ConflictError, NotFoundError } from "../lib/errors.js";

function parseReferralRules(raw: unknown): ReferralRulesDto {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    isActive: typeof obj.isActive === "boolean" ? obj.isActive : true,
    referrerPoints:
      typeof obj.referrerPoints === "number" ? obj.referrerPoints : 150,
    refereePoints:
      typeof obj.refereePoints === "number" ? obj.refereePoints : 100,
    minOrderAmount:
      typeof obj.minOrderAmount === "number" ? obj.minOrderAmount : 0,
    updatedAt:
      typeof obj.updatedAt === "string"
        ? obj.updatedAt
        : new Date().toISOString(),
  };
}

export async function registerReferralRoutes(app: FastifyInstance) {
  // BE-19: Merchant referral rules, stats, leaderboard & activity
  app.get(
    "/api/v1/referrals",
    { preHandler: [requireAuth] },
    async (request): Promise<ReferralSummaryDto> => {
      const merchantId = request.auth.merchantId;
      const [merchant, referrals] = await Promise.all([
        prisma.merchant.findUnique({
          where: { id: merchantId },
          select: { referralConfig: true },
        }),
        prisma.referral.findMany({
          where: { merchantId },
          include: {
            referrer: {
              select: { id: true, name: true, phone: true, referralCode: true },
            },
            referee: {
              select: { id: true, name: true, phone: true },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      const rules = parseReferralRules(merchant?.referralConfig);
      const completed = referrals.filter((r) => r.status === "COMPLETED");
      const pending = referrals.filter((r) => r.status !== "COMPLETED");

      const leaderMap = new Map<
        string,
        {
          customerId: string;
          name: string | null;
          phone: string;
          referralCode: string | null;
          completedCount: number;
          pointsEarned: number;
        }
      >();

      for (const ref of completed) {
        const key = ref.referrerId;
        const entry = leaderMap.get(key) ?? {
          customerId: ref.referrer.id,
          name: ref.referrer.name,
          phone: ref.referrer.phone,
          referralCode: ref.referrer.referralCode ?? ref.code,
          completedCount: 0,
          pointsEarned: 0,
        };
        entry.completedCount += 1;
        entry.pointsEarned += ref.rewardPoints;
        leaderMap.set(key, entry);
      }

      return {
        rules,
        stats: {
          totalReferrals: referrals.length,
          completedReferrals: completed.length,
          pendingReferrals: pending.length,
          totalPointsAwarded: completed.reduce(
            (sum, r) => sum + r.rewardPoints,
            0
          ),
        },
        leaderboard: Array.from(leaderMap.values())
          .sort((a, b) => b.completedCount - a.completedCount)
          .slice(0, 10),
        recentReferrals: referrals.slice(0, 25).map((r) => ({
          id: r.id,
          code: r.code,
          status: r.status === "COMPLETED" ? "COMPLETED" : "PENDING",
          rewardPoints: r.rewardPoints,
          referrerName: r.referrer.name,
          referrerPhone: r.referrer.phone,
          refereeName: r.referee?.name ?? null,
          refereePhone: r.referee?.phone ?? null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    }
  );

  // BE-19: Update referral reward rules
  app.put(
    "/api/v1/referrals",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = UpdateReferralRulesSchema.parse(request.body);
      const nextRules: ReferralRulesDto = {
        ...body,
        updatedAt: new Date().toISOString(),
      };

      await prisma.merchant.update({
        where: { id: request.auth.merchantId },
        data: { referralConfig: nextRules as unknown as Prisma.InputJsonValue },
      });

      return { rules: nextRules };
    }
  );

  // BE-19: Public referral lookup (returns store rules + customer's referral code by phone)
  app.get("/api/v1/public/:storeSlug/refer", async (request) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const query = request.query as { phone?: string };

    const merchant = await prisma.merchant.findUnique({
      where: { slug: storeSlug },
    });
    if (!merchant) {
      throw new NotFoundError("Store not found");
    }

    const rules = parseReferralRules(merchant.referralConfig);
    let customerData: {
      id: string;
      name: string | null;
      phone: string;
      referralCode: string;
    } | null = null;

    if (query.phone?.trim()) {
      const { phone } = normalizePhone(query.phone);
      let customer = await prisma.customer.findUnique({
        where: { merchantId_phone: { merchantId: merchant.id, phone } },
      });
      if (customer) {
        if (!customer.referralCode) {
          customer = await prisma.customer.update({
            where: { id: customer.id },
            data: { referralCode: generateReferralCode(customer.name ?? phone) },
          });
        }
        customerData = {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          referralCode: customer.referralCode ?? "",
        };
      }
    }

    return {
      store: {
        id: merchant.id,
        name: merchant.name,
        slug: merchant.slug,
        logoUrl: merchant.logoUrl,
        bannerUrl: merchant.bannerUrl,
        primaryColor: merchant.primaryColor,
        currency: merchant.currency,
        googleReviewUrl: merchant.googleReviewUrl,
      },
      rules,
      customer: customerData,
    };
  });

  // BE-19: Public dual-sided referral claim (awards points to both referrer and referee)
  app.post("/api/v1/public/:storeSlug/refer/claim", async (request, reply) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const body = ClaimReferralSchema.parse(request.body);
    const code = body.referralCode.trim().toUpperCase();
    const { phone: refereePhone, isValid } = normalizePhone(body.refereePhone);

    if (!refereePhone || !isValid) {
      throw new BadRequestError("Valid referee phone number is required");
    }

    const merchant = await prisma.merchant.findUnique({
      where: { slug: storeSlug },
    });
    if (!merchant) {
      throw new NotFoundError("Store not found");
    }

    const rules = parseReferralRules(merchant.referralConfig);
    if (!rules.isActive) {
      throw new BadRequestError("Referral program is currently paused");
    }

    const referrer = await prisma.customer.findFirst({
      where: {
        merchantId: merchant.id,
        referralCode: { equals: code, mode: "insensitive" },
      },
    });
    if (!referrer) {
      throw new NotFoundError("Referral code not found for this store");
    }
    if (referrer.phone === refereePhone) {
      throw new BadRequestError("You cannot claim your own referral code");
    }

    const outcome = await prisma.$transaction(async (tx) => {
      let referee = await tx.customer.findUnique({
        where: {
          merchantId_phone: { merchantId: merchant.id, phone: refereePhone },
        },
        include: { referredBy: true },
      });

      if (referee?.referredBy) {
        throw new ConflictError("This mobile number has already claimed a referral");
      }

      if (!referee) {
        referee = await tx.customer.create({
          data: {
            merchantId: merchant.id,
            phone: refereePhone,
            isPhoneValid: isValid,
            name: body.refereeName?.trim() || null,
            pointsBalance: rules.refereePoints,
            referralCode: generateReferralCode(
              body.refereeName ?? refereePhone
            ),
          },
          include: { referredBy: true },
        });
      } else {
        referee = await tx.customer.update({
          where: { id: referee.id },
          data: {
            ...(body.refereeName?.trim() && !referee.name
              ? { name: body.refereeName.trim() }
              : {}),
            pointsBalance: { increment: rules.refereePoints },
          },
          include: { referredBy: true },
        });
      }

      await tx.customer.update({
        where: { id: referrer.id },
        data: {
          pointsBalance: { increment: rules.referrerPoints },
        },
      });

      if (rules.refereePoints > 0) {
        await tx.loyaltyTransaction.create({
          data: {
            merchantId: merchant.id,
            customerId: referee.id,
            txType: "EARN",
            pointsDelta: rules.refereePoints,
            cashbackDelta: 0,
            revenueImpact: 0,
            note: `Referral welcome bonus (code ${code})`,
          },
        });
      }

      if (rules.referrerPoints > 0) {
        await tx.loyaltyTransaction.create({
          data: {
            merchantId: merchant.id,
            customerId: referrer.id,
            txType: "EARN",
            pointsDelta: rules.referrerPoints,
            cashbackDelta: 0,
            revenueImpact: 0,
            note: `Referral reward for inviting ${referee.name || referee.phone}`,
          },
        });
      }

      const uniqueClaimCode = `${code}-${referee.id.slice(-4).toUpperCase()}`;
      await tx.referral.create({
        data: {
          merchantId: merchant.id,
          referrerId: referrer.id,
          refereeId: referee.id,
          code: uniqueClaimCode,
          status: "COMPLETED",
          rewardPoints: rules.referrerPoints,
        },
      });

      return { referee };
    });

    return reply.status(201).send({
      referralCode: code,
      referrerName: referrer.name,
      referrerPointsAwarded: rules.referrerPoints,
      refereePointsAwarded: rules.refereePoints,
      refereeId: outcome.referee.id,
      message: `Awarded ${rules.refereePoints} points to you and ${rules.referrerPoints} points to ${
        referrer.name || "your friend"
      }!`,
    });
  });
}
