import { deductCreditsAtomic, prisma } from "@business-expand/db";
import {
  normalizePhone,
  ReplyFeedbackSchema,
  ResolveFeedbackSchema,
  SubmitFeedbackSchema,
  type FeedbackItemDto,
  type FeedbackSummaryDto,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";
import { enqueueDirectWhatsappJob } from "../lib/queues.js";

export async function registerFeedbackRoutes(app: FastifyInstance) {
  // BE-18: Public customer feedback submission with smart routing (>=4 Google Review, <=3 Internal)
  app.post("/api/v1/public/:storeSlug/feedback", async (request, reply) => {
    const { storeSlug } = request.params as { storeSlug: string };
    const body = SubmitFeedbackSchema.parse(request.body);

    const merchant = await prisma.merchant.findUnique({
      where: { slug: storeSlug },
      select: { id: true, name: true, googleReviewUrl: true },
    });
    if (!merchant) {
      throw new NotFoundError("Store not found");
    }

    let customerId: string | null = null;
    if (body.phone?.trim()) {
      const { phone } = normalizePhone(body.phone);
      const customer = await prisma.customer.findUnique({
        where: { merchantId_phone: { merchantId: merchant.id, phone } },
        select: { id: true },
      });
      customerId = customer?.id ?? null;
    }

    const routedTo = body.rating >= 4 ? "GOOGLE_REVIEW" : "INTERNAL";
    const feedback = await prisma.feedback.create({
      data: {
        merchantId: merchant.id,
        customerId,
        rating: body.rating,
        comment: body.comment?.trim() || null,
        routedTo,
        isResolved: routedTo === "GOOGLE_REVIEW",
      },
    });

    return reply.status(201).send({
      feedback: {
        id: feedback.id,
        rating: feedback.rating,
        routedTo,
      },
      googleReviewUrl:
        routedTo === "GOOGLE_REVIEW" ? merchant.googleReviewUrl : null,
      message:
        routedTo === "GOOGLE_REVIEW"
          ? "Thank you for the great rating! We would love a quick Google review."
          : "Thank you for telling us. Our store manager has been alerted to follow up.",
    });
  });

  // BE-18: Merchant feedback dashboard list & KPIs
  app.get(
    "/api/v1/feedback",
    { preHandler: [requireAuth] },
    async (request): Promise<FeedbackSummaryDto> => {
      const merchantId = request.auth.merchantId;

      const rows = await prisma.feedback.findMany({
        where: { merchantId },
        include: {
          customer: {
            select: { name: true, phone: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const totalFeedbacks = rows.length;
      const averageRating =
        totalFeedbacks > 0
          ? Number(
              (
                rows.reduce((sum, item) => sum + item.rating, 0) / totalFeedbacks
              ).toFixed(1)
            )
          : 0;
      const negativeCount = rows.filter((r) => r.rating <= 3).length;
      const negativePercent =
        totalFeedbacks > 0
          ? Math.round((negativeCount / totalFeedbacks) * 100)
          : 0;
      const unresolvedCount = rows.filter(
        (r) => r.routedTo === "INTERNAL" && !r.isResolved
      ).length;

      const items: FeedbackItemDto[] = rows.map((row) => ({
        id: row.id,
        merchantId: row.merchantId,
        customerId: row.customerId,
        customerName: row.customer?.name ?? null,
        customerPhone: row.customer?.phone ?? null,
        rating: row.rating,
        comment: row.comment,
        routedTo: row.routedTo === "GOOGLE_REVIEW" ? "GOOGLE_REVIEW" : "INTERNAL",
        isResolved: row.isResolved,
        resolutionNote: row.resolutionNote ?? null,
        repliedAt: row.repliedAt ? row.repliedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      }));

      return {
        stats: {
          totalFeedbacks,
          averageRating,
          negativePercent,
          unresolvedCount,
        },
        items,
      };
    }
  );

  // BE-18: Resolve or reopen an internal feedback alert
  app.patch(
    "/api/v1/feedback/:id/resolve",
    { preHandler: [requireAuth] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = ResolveFeedbackSchema.parse(request.body ?? {});

      const existing = await prisma.feedback.findFirst({
        where: { id, merchantId: request.auth.merchantId },
      });
      if (!existing) {
        throw new NotFoundError("Feedback entry not found");
      }

      const updated = await prisma.feedback.update({
        where: { id },
        data: {
          isResolved: body.isResolved,
          ...(body.resolutionNote !== undefined
            ? { resolutionNote: body.resolutionNote || null }
            : {}),
        },
        include: {
          customer: {
            select: { name: true, phone: true },
          },
        },
      });

      return {
        feedback: {
          id: updated.id,
          merchantId: updated.merchantId,
          customerId: updated.customerId,
          customerName: updated.customer?.name ?? null,
          customerPhone: updated.customer?.phone ?? null,
          rating: updated.rating,
          comment: updated.comment,
          routedTo:
            updated.routedTo === "GOOGLE_REVIEW" ? "GOOGLE_REVIEW" : "INTERNAL",
          isResolved: updated.isResolved,
          resolutionNote: updated.resolutionNote ?? null,
          repliedAt: updated.repliedAt ? updated.repliedAt.toISOString() : null,
          createdAt: updated.createdAt.toISOString(),
        },
      };
    }
  );

  // Send direct WhatsApp recovery reply to a customer from a feedback alert
  app.post(
    "/api/v1/feedback/:id/reply",
    { preHandler: [requireAuth] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = ReplyFeedbackSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const existing = await prisma.feedback.findFirst({
        where: { id, merchantId },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          merchant: { select: { name: true } },
        },
      });
      if (!existing) {
        throw new NotFoundError("Feedback entry not found");
      }

      let whatsappSent = false;
      let remainingBalance: number | undefined;

      if (existing.customerId && existing.customer?.phone) {
        const deduction = await deductCreditsAtomic(
          merchantId,
          body.channel,
          1,
          "FEEDBACK_REPLY",
          prisma
        );
        remainingBalance = deduction.balance;

        const now = new Date();
        const conversation = await prisma.whatsappConversation.upsert({
          where: {
            merchantId_customerId: {
              merchantId,
              customerId: existing.customerId,
            },
          },
          create: {
            merchantId,
            customerId: existing.customerId,
            lastMessageAt: now,
            unreadCount: 0,
          },
          update: { lastMessageAt: now },
        });

        const recentInbound = await prisma.whatsappMessage.findFirst({
          where: {
            conversationId: conversation.id,
            direction: "INBOUND",
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
          select: { id: true },
        });

        const msg = await prisma.whatsappMessage.create({
          data: {
            conversationId: conversation.id,
            direction: "OUTBOUND",
            body: body.message,
          },
        });

        await enqueueDirectWhatsappJob({
          merchantId,
          conversationId: conversation.id,
          whatsappMessageId: msg.id,
          channel: body.channel,
          toPhone: existing.customer.phone,
          body: body.message,
          useTemplate: !recentInbound,
          customerName: existing.customer.name,
          storeName: existing.merchant?.name,
        });
        whatsappSent = true;
      }

      const updated = await prisma.feedback.update({
        where: { id: existing.id },
        data: {
          resolutionNote: body.message,
          repliedAt: new Date(),
          isResolved: body.markResolved,
        },
        include: {
          customer: { select: { name: true, phone: true } },
        },
      });

      return {
        feedback: {
          id: updated.id,
          merchantId: updated.merchantId,
          customerId: updated.customerId,
          customerName: updated.customer?.name ?? null,
          customerPhone: updated.customer?.phone ?? null,
          rating: updated.rating,
          comment: updated.comment,
          routedTo:
            updated.routedTo === "GOOGLE_REVIEW" ? "GOOGLE_REVIEW" : "INTERNAL",
          isResolved: updated.isResolved,
          resolutionNote: updated.resolutionNote ?? null,
          repliedAt: updated.repliedAt ? updated.repliedAt.toISOString() : null,
          createdAt: updated.createdAt.toISOString(),
        },
        whatsappSent,
        remainingBalance,
      };
    }
  );
}
