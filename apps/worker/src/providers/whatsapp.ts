import crypto from "node:crypto";
import type { ProviderSendRequest, ProviderSendResult } from "./types.js";

/**
 * Sends a WhatsApp message using Meta Cloud API when WHATSAPP_ACCESS_TOKEN and
 * WHATSAPP_PHONE_NUMBER_ID are set; otherwise simulates delivery in sandbox mode.
 */
export async function sendWhatsappMessage(
  req: ProviderSendRequest
): Promise<ProviderSendResult> {
  if (!req.toPhone) {
    return {
      success: false,
      sandbox: true,
      providerMsgId: "",
      errorMessage: "Customer phone number is missing",
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!token || !phoneNumberId) {
    const mockId = `wamid.sandbox_${crypto.randomBytes(6).toString("hex")}`;
    console.log(
      `[provider:whatsapp:sandbox] (${req.channel}) to=${req.toPhone} msgId=${mockId}`
    );
    return { success: true, sandbox: true, providerMsgId: mockId };
  }

  const cleanTo = req.toPhone.replace(/[^\d]/g, "");
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en";

  const sanitizeParam = (value: string) =>
    value
      .replace(/[\r\n\t]+/g, " ")
      .replace(/ {5,}/g, "    ")
      .trim()
      .slice(0, 1000) || "-";

  const payload =
    req.useTemplate && templateName
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanTo,
          type: "template",
          template: {
            name: templateName,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: [
                  {
                    type: "text",
                    text: sanitizeParam(req.customerName?.trim() || "there"),
                  },
                  {
                    type: "text",
                    text: sanitizeParam(req.storeName?.trim() || "our store"),
                  },
                  {
                    type: "text",
                    text: sanitizeParam(req.body),
                  },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanTo,
          type: "text",
          text: { preview_url: false, body: req.body },
        };

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    return {
      success: false,
      sandbox: false,
      providerMsgId: "",
      errorMessage: `Meta WhatsApp API error (${res.status}): ${text.slice(0, 180)}`,
    };
  }

  const data = (await res.json()) as { messages?: Array<{ id?: string }> };
  const providerMsgId =
    data.messages?.[0]?.id ?? `wamid_${crypto.randomBytes(6).toString("hex")}`;
  return { success: true, sandbox: false, providerMsgId };
}
