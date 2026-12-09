import { prisma, scanSmartInsightsForMerchant } from "@business-expand/db";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { NotFoundError } from "../lib/errors.js";

export async function registerSmartInsightsRoutes(app: FastifyInstance) {
  // BE-11: List smart insights (auto-scanning when none exist or refresh=1)
  app.get(
    "/api/v1/smart-insights",
    { preHandler: [requireAuth] },
    async (request) => {
      const merchantId = request.auth.merchantId;
      const query = request.query as { refresh?: string };

      const existingCount = await prisma.smartInsight.count({
        where: { merchantId },
      });

      if (existingCount === 0 || query.refresh === "1") {
        await scanSmartInsightsForMerchant(prisma, merchantId);
      }

      const items = await prisma.smartInsight.findMany({
        where: { merchantId },
        orderBy: { createdAt: "desc" },
      });

      return { items };
    }
  );

  // BE-11: Dismiss a smart insight
  app.post(
    "/api/v1/smart-insights/:id/dismiss",
    { preHandler: [requireAuth] },
    async (request) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.smartInsight.findFirst({
        where: { id, merchantId: request.auth.merchantId },
      });
      if (!existing) {
        throw new NotFoundError("Smart insight not found");
      }

      const updated = await prisma.smartInsight.update({
        where: { id },
        data: { isDismissed: true },
      });

      return { id: updated.id, isDismissed: updated.isDismissed };
    }
  );
}
