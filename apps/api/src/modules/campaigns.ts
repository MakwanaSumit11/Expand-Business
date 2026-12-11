import {
  CampaignStatus,
  deductCreditsAtomic,
  prisma,
  refundCreditsAtomic,
  type MessageChannel,
} from "@business-expand/db";
import {
  CampaignSegmentFilterSchema,
  CreateCampaignSchema,
  DeliveryStatusWebhookSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";
import { enqueueCampaignDispatchJob } from "../lib/queues.js";
import {
  buildAudienceWhere,
  renderMessageTemplate,
} from "../services/campaign.service.js";

export async function registerCampaignRoutes(app: FastifyInstance) {
  // BE-15: List campaigns
  app.get("/api/v1/campaigns", { preHandler: [requireAuth] }, async (request) => {
    const items = await prisma.campaign.findMany({
      where: { merchantId: request.auth.merchantId },
      orderBy: { createdAt: "desc" },
    });
    return { items };
  });

  // BE-15: Audience segment preview for campaign creator
  app.post(
    "/api/v1/campaigns/audience-preview",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = request.body as {
        channel?: MessageChannel;
        segmentFilter?: unknown;
      };
      const filter = CampaignSegmentFilterSchema.parse(body?.segmentFilter ?? {});
      const merchantId = request.auth.merchantId;

      const baseWhere = buildAudienceWhere(merchantId, filter);
      const channelWhere = buildAudienceWhere(
        merchantId,
        filter,
        body?.channel ?? "WHATSAPP_MARKETING"
      );

      const [totalMatching, eligibleForChannel, sampleRecipients] =
        await Promise.all([
          prisma.customer.count({ where: baseWhere }),
          prisma.customer.count({ where: channelWhere }),
          prisma.customer.findMany({
            where: channelWhere,
            select: {
              id: true,
              name: true,
              phone: true,
              email: true,
              lifecycleStage: true,
            },
            orderBy: { lastVisitAt: "desc" },
            take: 5,
          }),
        ]);

      return {
        totalMatching,
        eligibleForChannel,
        sampleRecipients,
      };
    }
  );

  // BE-15: Create & dispatch or schedule campaign
  app.post(
    "/api/v1/campaigns",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = CreateCampaignSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const scheduledDate = body.scheduledAt ? new Date(body.scheduledAt) : null;
      if (scheduledDate && Number.isNaN(scheduledDate.getTime())) {
        throw new BadRequestError("Invalid scheduledAt timestamp");
      }

      const where = buildAudienceWhere(merchantId, body.segmentFilter, body.channel);
      const [merchant, recipients] = await Promise.all([
        prisma.merchant.findUnique({
          where: { id: merchantId },
          select: { name: true, slug: true, currency: true },
        }),
        prisma.customer.findMany({
          where,
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            pointsBalance: true,
            cashbackBalance: true,
            visitCount: true,
            totalSpent: true,
            lifecycleStage: true,
            lastVisitAt: true,
            referralCode: true,
          },
        }),
      ]);

      const shouldSchedule = !body.sendNow && scheduledDate && scheduledDate > new Date();
      const delayMs = shouldSchedule
        ? scheduledDate.getTime() - Date.now()
        : 0;

      // Deduct 1 credit per eligible recipient atomically before dispatching
      let remainingBalance: number | undefined;
      if (recipients.length > 0) {
        const deduction = await deductCreditsAtomic(
          merchantId,
          body.channel,
          recipients.length,
          "CAMPAIGN_SEND",
          prisma
        );
        remainingBalance = deduction.balance;
      }

      const initialStatus =
        recipients.length === 0
          ? CampaignStatus.COMPLETED
          : shouldSchedule
            ? CampaignStatus.SCHEDULED
            : CampaignStatus.SENDING;

      const campaign = await prisma.campaign.create({
        data: {
          merchantId,
          name: body.name,
          channel: body.channel,
          segmentFilter: body.segmentFilter,
          templateBody: body.templateBody,
          headerText: body.headerText || null,
          footerText: body.footerText || null,
          metaTemplateName: body.metaTemplateName || null,
          mediaUrl: body.mediaUrl || null,
          buttons: body.buttons ?? [],
          status: initialStatus,
          scheduledAt: scheduledDate,
          sentCount: recipients.length,
        },
      });

      const customerPortalBase =
        process.env.NEXT_PUBLIC_CUSTOMER_APP_URL?.replace(/\/$/, "") ||
        "http://localhost:3001";
      const rewardLink = merchant?.slug
        ? `${customerPortalBase}/c/${merchant.slug}`
        : customerPortalBase;

      const queuedRecipients: Array<{
        messageLogId: string;
        customerId: string;
        customerName?: string | null;
        toPhone?: string | null;
        toEmail?: string | null;
        headerText?: string | null;
        footerText?: string | null;
        body: string;
      }> = [];

      for (const customer of recipients) {
        const log = await prisma.messageLog.create({
          data: {
            merchantId,
            customerId: customer.id,
            campaignId: campaign.id,
            channel: body.channel,
            status: "QUEUED",
          },
        });
        const vars = {
          customerName: customer.name,
          storeName: merchant?.name,
          pointsBalance: customer.pointsBalance,
          cashbackBalance: customer.cashbackBalance,
          visitCount: customer.visitCount,
          totalSpent: customer.totalSpent,
          lifecycleStage: customer.lifecycleStage,
          lastVisitAt: customer.lastVisitAt,
          referralCode: customer.referralCode,
          rewardLink,
          currency: merchant?.currency,
        };
        queuedRecipients.push({
          messageLogId: log.id,
          customerId: customer.id,
          customerName: customer.name,
          toPhone: customer.phone,
          toEmail: customer.email,
          headerText: body.headerText
            ? renderMessageTemplate(body.headerText, vars)
            : null,
          footerText: body.footerText
            ? renderMessageTemplate(body.footerText, vars)
            : null,
          body: renderMessageTemplate(body.templateBody, vars),
        });
      }

      if (queuedRecipients.length > 0) {
        await enqueueCampaignDispatchJob(
          {
            merchantId,
            campaignId: campaign.id,
            channel: body.channel,
            merchantName: merchant?.name ?? "Expand Business Store",
            headerText: body.headerText || null,
            footerText: body.footerText || null,
            metaTemplateName: body.metaTemplateName || null,
            mediaUrl: body.mediaUrl || null,
            buttons: body.buttons ?? [],
            recipients: queuedRecipients,
          },
          delayMs
        );
      }

      return reply.status(201).send({
        campaign,
        queuedCount: queuedRecipients.length,
        remainingBalance,
      });
    }
  );

  // BE-15: Delivery status webhook (updates MessageLog and refunds on FAILED)
  app.post("/api/v1/webhooks/delivery-status", async (request) => {
    const body = DeliveryStatusWebhookSchema.parse(request.body);
    if (!body.messageLogId && !body.providerMsgId) {
      throw new BadRequestError("Provide messageLogId or providerMsgId");
    }

    const log = await prisma.messageLog.findFirst({
      where: body.messageLogId
        ? { id: body.messageLogId }
        : { providerMsgId: body.providerMsgId },
    });
    if (!log) {
      throw new NotFoundError("Message log not found");
    }

    const wasAlreadyFailed = log.status === "FAILED";
    const updated = await prisma.messageLog.update({
      where: { id: log.id },
      data: {
        status: body.status,
        ...(body.providerMsgId ? { providerMsgId: body.providerMsgId } : {}),
        ...(body.errorMessage ? { errorMessage: body.errorMessage } : {}),
        ...(body.status === "SENT" || body.status === "DELIVERED"
          ? { sentAt: log.sentAt ?? new Date() }
          : {}),
      },
    });

    if (body.status === "FAILED" && !wasAlreadyFailed) {
      await refundCreditsAtomic(log.merchantId, log.channel, 1, "REFUND", prisma);
    }

    return { messageLog: updated };
  });
}
