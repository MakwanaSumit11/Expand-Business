import { generateReferralCode, prisma } from "@business-expand/db";
import {
  CreateMembershipPlanSchema,
  EnrollMembershipSchema,
  normalizePhone,
  UpdateMembershipPlanSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";

export async function registerMembershipRoutes(app: FastifyInstance) {
  // BE-20: List membership plans & subscriptions
  app.get(
    "/api/v1/membership/plans",
    { preHandler: [requireAuth] },
    async (request) => {
      const merchantId = request.auth.merchantId;

      const [plans, subscriptions] = await Promise.all([
        prisma.membershipPlan.findMany({
          where: { merchantId },
          orderBy: { createdAt: "desc" },
        }),
        prisma.customerMembership.findMany({
          where: { plan: { merchantId } },
          include: {
            plan: { select: { name: true, price: true } },
            customer: { select: { name: true, phone: true } },
          },
          orderBy: { startsAt: "desc" },
        }),
      ]);

      const now = new Date();
      return {
        plans: plans.map((p) => ({
          id: p.id,
          merchantId: p.merchantId,
          name: p.name,
          price: p.price,
          durationDays: p.durationDays,
          perksSummary: p.perksSummary,
          isActive: p.isActive,
          activeSubscribersCount: subscriptions.filter(
            (s) => s.planId === p.id && s.status === "ACTIVE" && s.expiresAt > now
          ).length,
          createdAt: p.createdAt.toISOString(),
        })),
        subscriptions: subscriptions.map((s) => ({
          id: s.id,
          planId: s.planId,
          planName: s.plan.name,
          planPrice: s.plan.price,
          customerId: s.customerId,
          customerName: s.customer.name,
          customerPhone: s.customer.phone,
          startsAt: s.startsAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          status:
            s.status === "ACTIVE" && s.expiresAt <= now
              ? "EXPIRED"
              : (s.status as "ACTIVE" | "EXPIRED" | "CANCELLED"),
        })),
      };
    }
  );

  // BE-20: Create VIP membership plan
  app.post(
    "/api/v1/membership/plans",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = CreateMembershipPlanSchema.parse(request.body);
      const plan = await prisma.membershipPlan.create({
        data: {
          merchantId: request.auth.merchantId,
          name: body.name,
          price: body.price,
          durationDays: body.durationDays,
          perksSummary: body.perksSummary,
          isActive: body.isActive,
        },
      });

      return reply.status(201).send({
        plan: {
          ...plan,
          activeSubscribersCount: 0,
          createdAt: plan.createdAt.toISOString(),
        },
      });
    }
  );

  // BE-20: Update or toggle VIP membership plan
  app.put(
    "/api/v1/membership/plans",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = UpdateMembershipPlanSchema.parse(request.body);
      const existing = await prisma.membershipPlan.findFirst({
        where: { id: body.id, merchantId: request.auth.merchantId },
      });
      if (!existing) {
        throw new NotFoundError("Membership plan not found");
      }

      const plan = await prisma.membershipPlan.update({
        where: { id: existing.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.price !== undefined ? { price: body.price } : {}),
          ...(body.durationDays !== undefined
            ? { durationDays: body.durationDays }
            : {}),
          ...(body.perksSummary !== undefined
            ? { perksSummary: body.perksSummary }
            : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });

      return {
        plan: {
          ...plan,
          createdAt: plan.createdAt.toISOString(),
        },
      };
    }
  );

  // BE-20: Enroll or renew a customer's VIP membership pass
  app.post(
    "/api/v1/membership/enroll",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = EnrollMembershipSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const plan = await prisma.membershipPlan.findFirst({
        where: { id: body.planId, merchantId },
      });
      if (!plan) {
        throw new NotFoundError("Membership plan not found");
      }

      let customer = body.customerId
        ? await prisma.customer.findFirst({
            where: { id: body.customerId, merchantId },
          })
        : null;

      if (!customer && body.phone) {
        const { phone, isValid } = normalizePhone(body.phone);
        customer = await prisma.customer.upsert({
          where: { merchantId_phone: { merchantId, phone } },
          create: {
            merchantId,
            phone,
            isPhoneValid: isValid,
            name: body.customerName?.trim() || null,
            referralCode: generateReferralCode(body.customerName ?? phone),
          },
          update: {
            ...(body.customerName?.trim() ? { name: body.customerName.trim() } : {}),
          },
        });
      }

      if (!customer) {
        throw new NotFoundError("Customer not found");
      }

      const startsAt = new Date();
      const expiresAt = new Date(startsAt);
      expiresAt.setDate(expiresAt.getDate() + plan.durationDays);

      const subscription = await prisma.customerMembership.create({
        data: {
          planId: plan.id,
          customerId: customer.id,
          startsAt,
          expiresAt,
          status: "ACTIVE",
        },
      });

      return reply.status(201).send({
        subscription: {
          id: subscription.id,
          planId: plan.id,
          planName: plan.name,
          planPrice: plan.price,
          customerId: customer.id,
          customerName: customer.name,
          customerPhone: customer.phone,
          startsAt: subscription.startsAt.toISOString(),
          expiresAt: subscription.expiresAt.toISOString(),
          status: "ACTIVE",
        },
      });
    }
  );
}
