import { prisma } from "@business-expand/db";
import { RecordOrderSchema } from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { recordOrderForMerchant } from "../services/order.service.js";

export async function registerOrderRoutes(app: FastifyInstance) {
  app.post("/api/v1/orders", { preHandler: [requireAuth] }, async (request, reply) => {
    const body = RecordOrderSchema.parse(request.body);
    const result = await recordOrderForMerchant(request.auth.merchantId, body);

    return reply.status(result.idempotentDuplicate ? 200 : 201).send(result);
  });

  app.get("/api/v1/orders", { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as { page?: string; limit?: string };
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where: { merchantId: request.auth.merchantId },
        include: {
          customer: {
            select: { id: true, name: true, phone: true },
          },
        },
        orderBy: { orderedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count({ where: { merchantId: request.auth.merchantId } }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  });
}
