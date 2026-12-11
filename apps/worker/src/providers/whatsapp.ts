import crypto from "node:crypto";
import type { ProviderSendRequest, ProviderSendResult } from "./types.js";

async function uploadDataUrlToMetaMedia(
  phoneNumberId: string,
  token: string,
  dataUrl: string
): Promise<string | null> {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;

  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const ext = mimeType.split("/")[1] || "png";
  const bytes = Buffer.from(match[2], "base64");
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", mimeType);
  form.append("file", new Blob([bytes], { type: mimeType }), `upload.${ext}`);

  const uploadRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/media`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    console.error(`[provider:whatsapp] Media upload failed (${uploadRes.status}): ${errText.slice(0, 180)}`);
    return null;
  }
  const uploaded = (await uploadRes.json()) as { id?: string };
  return uploaded.id ?? null;
}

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
      `[provider:whatsapp:sandbox] (${req.channel}) to=${req.toPhone} media=${req.mediaUrl ? "yes" : "no"} buttons=${req.buttons?.length ?? 0} msgId=${mockId}`
    );
    return { success: true, sandbox: true, providerMsgId: mockId };
  }

  const cleanTo = req.toPhone.replace(/[^\d]/g, "");
  const templateName =
    req.metaTemplateName?.trim() || process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en";
  const trimmedMedia = req.mediaUrl?.trim() || "";
  const hasPublicMediaUrl = /^https?:\/\//i.test(trimmedMedia);
  const uploadedMediaId =
    !hasPublicMediaUrl && /^data:image\//i.test(trimmedMedia)
      ? await uploadDataUrlToMetaMedia(phoneNumberId, token, trimmedMedia)
      : null;
  const imageParam = hasPublicMediaUrl
    ? { link: trimmedMedia }
    : uploadedMediaId
      ? { id: uploadedMediaId }
      : null;

  const composedBody = [
    req.headerText?.trim() ? req.headerText.trim() : "",
    req.body.trim(),
    req.footerText?.trim() ? req.footerText.trim() : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const sanitizeParam = (value: string) =>
    value
      .replace(/[\r\n\t]+/g, " ")
      .replace(/ {5,}/g, "    ")
      .trim()
      .slice(0, 1000) || "-";

  const templateComponents: Array<Record<string, unknown>> = [];
  if (imageParam) {
    templateComponents.push({
      type: "header",
      parameters: [
        {
          type: "image",
          image: imageParam,
        },
      ],
    });
  }
  templateComponents.push({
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
        text: sanitizeParam(composedBody),
      },
    ],
  });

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
            components: templateComponents,
          },
        }
      : imageParam
        ? {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: cleanTo,
            type: "image",
            image: {
              ...imageParam,
              caption: composedBody,
            },
          }
        : {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: cleanTo,
            type: "text",
            text: { preview_url: false, body: composedBody },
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
