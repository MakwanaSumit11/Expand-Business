import { prisma } from "@business-expand/db";
import { UpdateAutoCampaignSchema } from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { ensureDefaultAutoCampaigns } from "../services/auto-campaign.service.js";

export async function registerAutoCampaignRoutes(app: FastifyInstance) {
  // BE-16: List all 5 lifecycle auto-campaigns (auto-seeding defaults if needed)
  app.get(
    "/api/v1/auto-campaigns",
    { preHandler: [requireAuth] },
    async (request) => {
      const items = await ensureDefaultAutoCampaigns(request.auth.merchantId);
      const activeCount = items.filter((item) => item.isActive).length;

      return {
        items,
        activeCount,
        totalCount: 5,
      };
    }
  );

  // BE-16: Update a lifecycle auto-campaign trigger configuration
  app.put(
    "/api/v1/auto-campaigns",
    { preHandler: [requireAuth] },
    async (request) => {
      const body = UpdateAutoCampaignSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      await ensureDefaultAutoCampaigns(merchantId);

      const updated = await prisma.autoCampaign.update({
        where: {
          merchantId_trigger: {
            merchantId,
            trigger: body.trigger,
          },
        },
        data: {
          channel: body.channel,
          isActive: body.isActive,
          delayHours: body.delayHours,
          inactivityDays:
            body.trigger === "WIN_BACK" ? (body.inactivityDays ?? 45) : null,
          templateBody: body.templateBody,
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
}
