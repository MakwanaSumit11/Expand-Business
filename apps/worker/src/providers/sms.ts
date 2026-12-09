import crypto from "node:crypto";
import type { ProviderSendRequest, ProviderSendResult } from "./types.js";

/**
 * Dispatches an SMS via configured SMS_WEBHOOK_URL, or logs in local sandbox mode.
 */
export async function sendSmsMessage(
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

  const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
  const apiKey = process.env.SMS_API_KEY?.trim();

  if (!webhookUrl) {
    const mockId = `sms_sandbox_${crypto.randomBytes(6).toString("hex")}`;
    console.log(`[provider:sms:sandbox] to=${req.toPhone} msgId=${mockId}`);
    return { success: true, sandbox: true, providerMsgId: mockId };
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      to: req.toPhone,
      message: req.body,
    }),
  });

  if (!res.ok) {
    return {
      success: false,
      sandbox: false,
      providerMsgId: "",
      errorMessage: `SMS gateway error (${res.status})`,
    };
  }

  return {
    success: true,
    sandbox: false,
    providerMsgId: `sms_${crypto.randomBytes(6).toString("hex")}`,
  };
}
