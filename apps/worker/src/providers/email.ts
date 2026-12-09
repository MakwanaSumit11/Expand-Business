import crypto from "node:crypto";
import type { ProviderSendRequest, ProviderSendResult } from "./types.js";

/**
 * Dispatches an Email via Resend API when RESEND_API_KEY is configured,
 * falling back to sandbox mode in local dev.
 */
export async function sendEmailMessage(
  req: ProviderSendRequest
): Promise<ProviderSendResult> {
  if (!req.toEmail) {
    return {
      success: false,
      sandbox: true,
      providerMsgId: "",
      errorMessage: "Customer email address is missing",
    };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    const mockId = `email_sandbox_${crypto.randomBytes(6).toString("hex")}`;
    console.log(`[provider:email:sandbox] to=${req.toEmail} msgId=${mockId}`);
    return { success: true, sandbox: true, providerMsgId: mockId };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from:
        process.env.EMAIL_FROM?.trim() ||
        "Business Expand <onboarding@resend.dev>",
      to: [req.toEmail],
      subject: req.subject || "A quick update for you",
      text: req.body,
    }),
  });

  if (!res.ok) {
    return {
      success: false,
      sandbox: false,
      providerMsgId: "",
      errorMessage: `Resend API error (${res.status})`,
    };
  }

  const data = (await res.json()) as { id?: string };
  return {
    success: true,
    sandbox: false,
    providerMsgId: data.id ?? `email_${crypto.randomBytes(6).toString("hex")}`,
  };
}
