import {
  deductCreditsAtomic,
  prisma,
  refundCreditsAtomic,
} from "@business-expand/db";
import {
  normalizePhone,
  SendWhatsappMessageSchema,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../lib/errors.js";
import { enqueueDirectWhatsappJob } from "../lib/queues.js";

interface InboundWhatsappEvent {
  from: string;
  body: string;
  mediaUrl?: string;
  providerMsgId?: string;
  merchantId?: string;
}

function extractInboundEvents(payload: unknown): InboundWhatsappEvent[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = payload as Record<string, unknown>;

  // Simplified sandbox webhook payload: { from, body, merchantId? }
  if (typeof raw.from === "string" && typeof raw.body === "string") {
    return [
      {
        from: raw.from,
        body: raw.body,
        providerMsgId:
          typeof raw.providerMsgId === "string" ? raw.providerMsgId : undefined,
        merchantId:
          typeof raw.merchantId === "string" ? raw.merchantId : undefined,
      },
    ];
  }

  // Standard Meta Cloud API webhook payload
  const events: InboundWhatsappEvent[] = [];
  const entries = Array.isArray(raw.entry) ? raw.entry : [];
  for (const entry of entries) {
    const changes =
      entry && typeof entry === "object" && Array.isArray((entry as Record<string, unknown>).changes)
        ? ((entry as Record<string, unknown>).changes as Array<Record<string, unknown>>)
        : [];
    for (const change of changes) {
      const value =
        change.value && typeof change.value === "object"
          ? (change.value as Record<string, unknown>)
          : null;
      const messages = value && Array.isArray(value.messages)
        ? (value.messages as Array<Record<string, unknown>>)
        : [];
      for (const msg of messages) {
        const from = typeof msg.from === "string" ? msg.from : "";
        const textObj =
          msg.text && typeof msg.text === "object"
            ? (msg.text as Record<string, unknown>)
            : null;
        const buttonObj =
          msg.button && typeof msg.button === "object"
            ? (msg.button as Record<string, unknown>)
            : null;
        const interactiveObj =
          msg.interactive && typeof msg.interactive === "object"
            ? (msg.interactive as Record<string, unknown>)
            : null;
        const buttonReply =
          interactiveObj?.button_reply &&
          typeof interactiveObj.button_reply === "object"
            ? (interactiveObj.button_reply as Record<string, unknown>)
            : null;
        const listReply =
          interactiveObj?.list_reply &&
          typeof interactiveObj.list_reply === "object"
            ? (interactiveObj.list_reply as Record<string, unknown>)
            : null;
        const imageObj =
          msg.image && typeof msg.image === "object"
            ? (msg.image as Record<string, unknown>)
            : null;

        let body = "";
        let mediaUrl: string | undefined;
        if (textObj && typeof textObj.body === "string") {
          body = textObj.body;
        } else if (buttonObj && typeof buttonObj.text === "string") {
          body = buttonObj.text;
        } else if (buttonReply && typeof buttonReply.title === "string") {
          body = buttonReply.title;
        } else if (listReply && typeof listReply.title === "string") {
          body = listReply.title;
        } else if (imageObj) {
          if (typeof imageObj.id === "string" && imageObj.id.trim()) {
            mediaUrl = `/api/v1/whatsapp-chat/media/${encodeURIComponent(
              imageObj.id.trim()
            )}`;
          }
          body =
            typeof imageObj.caption === "string" && imageObj.caption.trim()
              ? imageObj.caption.trim()
              : "[image]";
        } else if (typeof msg.type === "string") {
          body = `[${msg.type}]`;
        }

        if (from && body) {
          events.push({
            from,
            body,
            mediaUrl,
            providerMsgId: typeof msg.id === "string" ? msg.id : undefined,
          });
        }
      }
    }
  }
  return events;
}

interface InboundStatusEvent {
  providerMsgId: string;
  status: "SENT" | "DELIVERED" | "READ" | "FAILED";
  errorMessage?: string;
}

function extractDeliveryStatuses(payload: unknown): InboundStatusEvent[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = payload as Record<string, unknown>;
  const entries = Array.isArray(raw.entry) ? raw.entry : [];
  const statuses: InboundStatusEvent[] = [];

  for (const entry of entries) {
    const changes =
      entry &&
      typeof entry === "object" &&
      Array.isArray((entry as Record<string, unknown>).changes)
        ? ((entry as Record<string, unknown>).changes as Array<
            Record<string, unknown>
          >)
        : [];
    for (const change of changes) {
      const value =
        change.value && typeof change.value === "object"
          ? (change.value as Record<string, unknown>)
          : null;
      const list =
        value && Array.isArray(value.statuses)
          ? (value.statuses as Array<Record<string, unknown>>)
          : [];
      for (const st of list) {
        const id = typeof st.id === "string" ? st.id : "";
        const rawStatus =
          typeof st.status === "string" ? st.status.toUpperCase() : "";
        if (
          id &&
          (rawStatus === "SENT" ||
            rawStatus === "DELIVERED" ||
            rawStatus === "READ" ||
            rawStatus === "FAILED")
        ) {
          const errors = Array.isArray(st.errors)
            ? (st.errors as Array<Record<string, unknown>>)
            : [];
          const errMsg =
            errors[0] && typeof errors[0].message === "string"
              ? errors[0].message
              : errors[0] && typeof errors[0].title === "string"
                ? errors[0].title
                : undefined;
          statuses.push({
            providerMsgId: id,
            status: rawStatus,
            errorMessage: errMsg,
          });
        }
      }
    }
  }
  return statuses;
}

export async function registerWhatsappChatRoutes(app: FastifyInstance) {
  // BE-17: List WhatsApp conversations for merchant inbox
  app.get(
    "/api/v1/whatsapp-chat/conversations",
    { preHandler: [requireAuth] },
    async (request) => {
      const conversations = await prisma.whatsappConversation.findMany({
        where: { merchantId: request.auth.merchantId },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              lifecycleStage: true,
              pointsBalance: true,
              visitCount: true,
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { lastMessageAt: "desc" },
      });

      return {
        items: conversations.map((c) => ({
          id: c.id,
          merchantId: c.merchantId,
          customerId: c.customerId,
          lastMessageAt: c.lastMessageAt,
          unreadCount: c.unreadCount,
          customer: c.customer,
          lastMessage: c.messages[0] ?? null,
        })),
      };
    }
  );

  // BE-17: Get chronological messages for a conversation (marks unreadCount = 0)
  app.get(
    "/api/v1/whatsapp-chat/conversations/:id/messages",
    { preHandler: [requireAuth] },
    async (request) => {
      const { id } = request.params as { id: string };
      const conversation = await prisma.whatsappConversation.findFirst({
        where: { id, merchantId: request.auth.merchantId },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              lifecycleStage: true,
              pointsBalance: true,
              visitCount: true,
            },
          },
        },
      });
      if (!conversation) {
        throw new NotFoundError("Conversation not found");
      }

      if (conversation.unreadCount > 0) {
        await prisma.whatsappConversation.update({
          where: { id: conversation.id },
          data: { unreadCount: 0 },
        });
      }

      const [messages, recentInbound] = await Promise.all([
        prisma.whatsappMessage.findMany({
          where: { conversationId: conversation.id },
          orderBy: { createdAt: "asc" },
        }),
        prisma.whatsappMessage.findFirst({
          where: {
            conversationId: conversation.id,
            direction: "INBOUND",
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
          select: { id: true },
        }),
      ]);

      return {
        conversation: { ...conversation, unreadCount: 0 },
        messages,
        hasOpen24hWindow: Boolean(recentInbound),
      };
    }
  );

  // BE-17: Start or open a WhatsApp conversation for any customer (cold outreach)
  app.post(
    "/api/v1/whatsapp-chat/conversations",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { customerId } = request.body as { customerId?: string };
      if (!customerId?.trim()) {
        throw new BadRequestError("customerId is required");
      }

      const merchantId = request.auth.merchantId;
      const customer = await prisma.customer.findFirst({
        where: { id: customerId.trim(), merchantId },
        select: {
          id: true,
          name: true,
          phone: true,
          lifecycleStage: true,
          pointsBalance: true,
          visitCount: true,
        },
      });
      if (!customer) {
        throw new NotFoundError("Customer not found");
      }

      const conversation = await prisma.whatsappConversation.upsert({
        where: {
          merchantId_customerId: { merchantId, customerId: customer.id },
        },
        create: {
          merchantId,
          customerId: customer.id,
          lastMessageAt: new Date(),
          unreadCount: 0,
        },
        update: {},
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              lifecycleStage: true,
              pointsBalance: true,
              visitCount: true,
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });

      return reply.status(200).send({
        ...conversation,
        lastMessage: conversation.messages[0] ?? null,
      });
    }
  );

  // BE-17: Send outbound WhatsApp message (deducts 1 credit atomically)
  app.post(
    "/api/v1/whatsapp-chat/conversations/:id/send",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = SendWhatsappMessageSchema.parse(request.body);
      const merchantId = request.auth.merchantId;

      const conversation = await prisma.whatsappConversation.findFirst({
        where: { id, merchantId },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          merchant: { select: { name: true } },
        },
      });
      if (!conversation) {
        throw new NotFoundError("Conversation not found");
      }

      const recentInbound =
        typeof prisma.whatsappMessage.findFirst === "function"
          ? await prisma.whatsappMessage.findFirst({
              where: {
                conversationId: conversation.id,
                direction: "INBOUND",
                createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
              },
              select: { id: true },
            })
          : null;

      const deduction = await deductCreditsAtomic(
        merchantId,
        body.channel,
        1,
        "WHATSAPP_CHAT_SEND",
        prisma
      );

      const now = new Date();
      const [message] = await prisma.$transaction([
        prisma.whatsappMessage.create({
          data: {
            conversationId: conversation.id,
            direction: "OUTBOUND",
            body: body.body,
            mediaUrl: body.mediaUrl || null,
          },
        }),
        prisma.whatsappConversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: now },
        }),
      ]);

      await enqueueDirectWhatsappJob({
        merchantId,
        conversationId: conversation.id,
        whatsappMessageId: message.id,
        channel: body.channel,
        toPhone: conversation.customer.phone,
        body: body.body,
        mediaUrl: body.mediaUrl || null,
        useTemplate: !recentInbound,
        customerName: conversation.customer.name,
        storeName: conversation.merchant?.name,
      });

      return reply.status(201).send({
        message,
        remainingBalance: deduction.balance,
      });
    }
  );

  // BE-17: Meta WhatsApp Webhook Verification (GET)
  app.get("/api/v1/webhooks/whatsapp", async (request, reply) => {
    const query = request.query as {
      "hub.mode"?: string;
      "hub.verify_token"?: string;
      "hub.challenge"?: string;
    };

    const mode = query["hub.mode"];
    const token = query["hub.verify_token"];
    const challenge = query["hub.challenge"];
    const expectedToken =
      process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "expand_business_verify";

    if (mode === "subscribe" && token === expectedToken && challenge) {
      return reply.type("text/plain").status(200).send(challenge);
    }

    throw new ForbiddenError("Invalid WhatsApp webhook verification token");
  });

  // BE-17: Meta WhatsApp Inbound Message & Delivery Status Webhook (POST)
  app.post("/api/v1/webhooks/whatsapp", async (request) => {
    const events = extractInboundEvents(request.body);
    const statusEvents = extractDeliveryStatuses(request.body);

    let processed = 0;

    for (const st of statusEvents) {
      const log = await prisma.messageLog.findFirst({
        where: { providerMsgId: st.providerMsgId },
      });
      if (!log) continue;
      const wasFailed = log.status === "FAILED";
      await prisma.messageLog.update({
        where: { id: log.id },
        data: {
          status: st.status,
          ...(st.errorMessage ? { errorMessage: st.errorMessage.slice(0, 500) } : {}),
          ...(st.status === "SENT" || st.status === "DELIVERED"
            ? { sentAt: log.sentAt ?? new Date() }
            : {}),
        },
      });
      if (st.status === "FAILED" && !wasFailed) {
        await refundCreditsAtomic(log.merchantId, log.channel, 1, "REFUND", prisma);
      }
      processed += 1;
    }

    if (events.length === 0) {
      return { processed };
    }

    for (const evt of events) {
      const { phone } = normalizePhone(evt.from);
      if (!phone) {
        throw new BadRequestError("Invalid sender phone in webhook payload");
      }

      const customers = await prisma.customer.findMany({
        where: {
          phone,
          ...(evt.merchantId ? { merchantId: evt.merchantId } : {}),
        },
      });

      for (const customer of customers) {
        const now = new Date();
        const conversation = await prisma.whatsappConversation.upsert({
          where: {
            merchantId_customerId: {
              merchantId: customer.merchantId,
              customerId: customer.id,
            },
          },
          create: {
            merchantId: customer.merchantId,
            customerId: customer.id,
            lastMessageAt: now,
            unreadCount: 1,
          },
          update: {
            lastMessageAt: now,
            unreadCount: { increment: 1 },
          },
        });

        await prisma.whatsappMessage.create({
          data: {
            conversationId: conversation.id,
            direction: "INBOUND",
            body: evt.body,
            mediaUrl: evt.mediaUrl ?? null,
            providerMsgId: evt.providerMsgId ?? null,
          },
        });
        processed += 1;
      }
    }

    return { processed };
  });

  // Proxy Meta WhatsApp inbound media by mediaId so <img> tags render customer photos
  app.get("/api/v1/whatsapp-chat/media/:mediaId", async (request, reply) => {
    const { mediaId } = request.params as { mediaId: string };
    const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    if (!token || !mediaId) {
      throw new NotFoundError("Media unavailable");
    }

    const metaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!metaRes.ok) {
      throw new NotFoundError("Media not found");
    }
    const metaData = (await metaRes.json()) as {
      url?: string;
      mime_type?: string;
    };
    if (!metaData.url) {
      throw new NotFoundError("Media URL missing");
    }

    const mediaRes = await fetch(metaData.url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!mediaRes.ok) {
      throw new NotFoundError("Could not download media");
    }

    const buffer = Buffer.from(await mediaRes.arrayBuffer());
    return reply
      .header("Content-Type", metaData.mime_type || "image/jpeg")
      .header("Cache-Control", "private, max-age=3600")
      .send(buffer);
  });

  // List approved Meta WhatsApp templates (from WABA if configured, plus .env default)
  app.get(
    "/api/v1/whatsapp-chat/templates",
    { preHandler: [requireAuth] },
    async () => {
      const defaultTpl = process.env.WHATSAPP_TEMPLATE_NAME?.trim() || "";
      const wabaId = process.env.WHATSAPP_WABA_ID?.trim();
      const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

      const items: Array<{ name: string; category?: string; language?: string }> = [];
      if (wabaId && token) {
        try {
          const res = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/message_templates?status=APPROVED&limit=50`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (res.ok) {
            const json = (await res.json()) as {
              data?: Array<{ name?: string; category?: string; language?: string }>;
            };
            for (const tpl of json.data ?? []) {
              if (tpl.name) {
                items.push({
                  name: tpl.name,
                  category: tpl.category,
                  language: tpl.language,
                });
              }
            }
          }
        } catch {
          // Fall back to default template below
        }
      }

      if (defaultTpl && !items.some((t) => t.name === defaultTpl)) {
        items.unshift({
          name: defaultTpl,
          category: "MARKETING",
          language: process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en",
        });
      }

      return { items, defaultTemplate: defaultTpl || null };
    }
  );
}
