import { prisma } from "@business-expand/db";
import { RecordOrderSchema } from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { UnauthorizedError } from "../lib/errors.js";
import { recordOrderForMerchant } from "../services/order.service.js";

function extractPosApiKey(headers: Record<string, string | string[] | undefined>): string | null {
  const headerKey = headers["x-pos-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return null;
}

export async function registerPosWebhookRoutes(app: FastifyInstance) {
  // BE-21: Live POS Webhook ingestion authenticated by Merchant.posApiKey
  app.post("/api/v1/webhooks/pos", async (request, reply) => {
    const posApiKey = extractPosApiKey(request.headers);
    if (!posApiKey) {
      throw new UnauthorizedError("Missing x-pos-api-key header");
    }

    const merchant = await prisma.merchant.findUnique({
      where: { posApiKey },
      select: { id: true, name: true },
    });
    if (!merchant) {
      throw new UnauthorizedError("Invalid POS API key");
    }

    const body = RecordOrderSchema.parse({
      ...(request.body && typeof request.body === "object"
        ? (request.body as Record<string, unknown>)
        : {}),
      source: "POS_WEBHOOK",
    });

    const result = await recordOrderForMerchant(merchant.id, {
      ...body,
      source: "POS_WEBHOOK",
    });

    return reply.status(result.idempotentDuplicate ? 200 : 201).send({
      merchantId: merchant.id,
      ...result,
    });
  });
}
