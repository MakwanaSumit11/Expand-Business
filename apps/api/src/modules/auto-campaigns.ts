import { prisma } from "@business-expand/db";
import {
  CreateAutoCampaignSchema,
  UpdateAutoCampaignSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";
import { ensureDefaultAutoCampaigns } from "../services/auto-campaign.service.js";

export async function registerAutoCampaignRoutes(app: FastifyInstance) {
  // BE-16: List all 5 lifecycle auto-campaigns + any custom auto-campaigns
  app.get(
    "/api/v1/auto-campaigns",
    { preHandler: [requireAuth] },
    async (request) => {
      const items = await ensureDefaultAutoCampaigns(request.auth.merchantId);
      const activeCount = items.filter((item) => item.isActive).length;

      return {
        items,
        activeCount,
        totalCount: items.length,
      };
    }
  );

  // Create a custom auto-campaign
  app.post(
    "/api/v1/auto-campaigns",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = CreateAutoCampaignSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const created = await prisma.autoCampaign.create({
        data: {
          merchantId,
          trigger: "CUSTOM",
          name: body.name,
          triggerRule: body.triggerRule || null,
          channel: body.channel,
          isActive: body.isActive,
          delayHours: body.delayHours,
          inactivityDays: body.inactivityDays ?? null,
          templateBody: body.templateBody,
          headerText: body.headerText || null,
          footerText: body.footerText || null,
          metaTemplateName: body.metaTemplateName || null,
          mediaUrl: body.mediaUrl || null,
          buttons: body.buttons ?? [],
        },
      });

      const all = await prisma.autoCampaign.findMany({
        where: { merchantId },
      });

      return reply.status(201).send({
        autoCampaign: created,
        activeCount: all.filter((item) => item.isActive).length,
      });
    }
  );

  // BE-16: Update a lifecycle or custom auto-campaign configuration
  app.put(
    "/api/v1/auto-campaigns",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = UpdateAutoCampaignSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      await ensureDefaultAutoCampaigns(merchantId);

      const target = body.id
        ? await prisma.autoCampaign.findFirst({
            where: { id: body.id, merchantId },
          })
        : await prisma.autoCampaign.findFirst({
            where: { merchantId, trigger: body.trigger },
          });

      if (!target) {
        throw new NotFoundError("Auto-campaign not found");
      }

      const updated = await prisma.autoCampaign.update({
        where: { id: target.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.triggerRule !== undefined
            ? { triggerRule: body.triggerRule }
            : {}),
          channel: body.channel,
          isActive: body.isActive,
          delayHours: body.delayHours,
          inactivityDays:
            body.trigger === "WIN_BACK"
              ? (body.inactivityDays ?? 45)
              : body.trigger === "CUSTOM"
                ? (body.inactivityDays ?? null)
                : null,
          templateBody: body.templateBody,
          headerText: body.headerText || null,
          footerText: body.footerText || null,
          metaTemplateName: body.metaTemplateName || null,
          mediaUrl: body.mediaUrl || null,
          buttons: body.buttons ?? [],
        },
      });

      const all = await prisma.autoCampaign.findMany({
        where: { merchantId },
        orderBy: { trigger: "asc" },
      });

      return {
        autoCampaign: updated,
        activeCount: all.filter((item) => item.isActive).length,
      };
    }
  );

  // Delete a custom auto-campaign
  app.delete(
    "/api/v1/auto-campaigns/:id",
    { preHandler: [requireAuth] },
    async (request) => {
      const { id } = request.params as { id: string };
      const merchantId = request.auth.merchantId;

      const existing = await prisma.autoCampaign.findFirst({
        where: { id, merchantId, trigger: "CUSTOM" },
      });
      if (!existing) {
        throw new NotFoundError("Custom auto-campaign not found");
      }

      await prisma.autoCampaign.delete({ where: { id: existing.id } });
      const all = await prisma.autoCampaign.findMany({
        where: { merchantId },
      });

      return {
        deletedId: existing.id,
        activeCount: all.filter((item) => item.isActive).length,
      };
    }
  );
}
